//! QKC policy-only Solana program. No token CPI, custody, or trade execution.
//! The program ID is assigned at deployment; no production ID is declared.
pub mod policy;
use policy::{Mandate,SIZE,read_u64};
use solana_program::{
    account_info::AccountInfo, clock::Clock, entrypoint::ProgramResult,
    program::invoke_signed, program_error::ProgramError, pubkey::Pubkey,
    rent::Rent, system_instruction, system_program, sysvar::Sysvar,
};
#[cfg(not(feature="no-entrypoint"))]
solana_program::entrypoint!(process_instruction);
const SEED:&[u8]=b"qkc-mandate-v1";

pub fn process_instruction(program_id:&Pubkey, accounts:&[AccountInfo], data:&[u8])->ProgramResult{
    match data.first().copied(){
        Some(0) if data.len()==65 => initialize(program_id,accounts,data),
        Some(1)|Some(2) if data.len()==49 => mutate(program_id,accounts,data),
        Some(3) if data.len()==10 && data[9]<=1 => mutate(program_id,accounts,data),
        _=>Err(ProgramError::InvalidInstructionData),
    }
}
fn verify_accounts(program_id:&Pubkey,authority:&AccountInfo,mandate:&AccountInfo)->Result<u8,ProgramError>{
    if !authority.is_signer{return Err(ProgramError::MissingRequiredSignature);}
    if !mandate.is_writable || mandate.executable || authority.key==mandate.key{return Err(ProgramError::InvalidArgument);}
    let (expected,bump)=Pubkey::find_program_address(&[SEED,authority.key.as_ref()],program_id);
    if expected!=*mandate.key{return Err(ProgramError::InvalidSeeds);}
    Ok(bump)
}
fn initialize(program_id:&Pubkey,accounts:&[AccountInfo],data:&[u8])->ProgramResult{
    let [authority,mandate,system]=accounts else{return Err(ProgramError::NotEnoughAccountKeys);};
    let bump=verify_accounts(program_id,authority,mandate)?;
    if !authority.is_writable || *authority.owner!=system_program::id() ||
       *system.key!=system_program::id() || !system.executable ||
       *mandate.owner!=system_program::id() || !mandate.data_is_empty(){
        return Err(ProgramError::InvalidAccountData);
    }
    let pool=data[1..33].try_into().map_err(|_|ProgramError::InvalidInstructionData)?;
    let s=Mandate::new(authority.key.to_bytes(),pool,read_u64(data,33)?,read_u64(data,41)?,
        read_u64(data,49)?,read_u64(data,57)?,Clock::get()?.slot)?;
    let rent=Rent::get()?.minimum_balance(SIZE);
    let bump_bytes=[bump];
    let seeds:&[&[u8]]=&[SEED,authority.key.as_ref(),&bump_bytes];
    // Support pre-funded system-owned PDAs; allocate and assign only after verifying seeds.
    let missing=rent.saturating_sub(mandate.lamports());
    if missing>0{
        solana_program::program::invoke(&system_instruction::transfer(authority.key,mandate.key,missing),
            &[authority.clone(),mandate.clone(),system.clone()])?;
    }
    invoke_signed(&system_instruction::allocate(mandate.key,SIZE as u64),&[mandate.clone(),system.clone()],&[seeds])?;
    invoke_signed(&system_instruction::assign(mandate.key,program_id),&[mandate.clone(),system.clone()],&[seeds])?;
    s.encode(&mut mandate.try_borrow_mut_data()?)?;
    Ok(())
}
fn mutate(program_id:&Pubkey,accounts:&[AccountInfo],data:&[u8])->ProgramResult{
    let [authority,mandate]=accounts else{return Err(ProgramError::NotEnoughAccountKeys);};
    verify_accounts(program_id,authority,mandate)?;
    if mandate.owner!=program_id{return Err(ProgramError::IncorrectProgramId);}
    let mut s=Mandate::decode(&mandate.try_borrow_data()?)?;
    if s.authority!=authority.key.to_bytes(){return Err(ProgramError::IllegalOwner);}
    let nonce=read_u64(data,1)?;
    match data[0]{
        1=>s.reserve(data[17..49].try_into().unwrap(),read_u64(data,9)?,nonce,Clock::get()?.slot)?,
        2=>s.release(data[17..49].try_into().unwrap(),read_u64(data,9)?,nonce)?,
        3=>s.set_paused(data[9]==1,nonce)?,
        _=>return Err(ProgramError::InvalidInstructionData),
    }
    s.encode(&mut mandate.try_borrow_mut_data()?)?;
    Ok(())
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test] fn invalid_instruction_lengths(){let p=Pubkey::new_unique();for d in [vec![],vec![0],vec![1;48],vec![3;10],vec![255]]{assert_eq!(process_instruction(&p,&[],&d),Err(ProgramError::InvalidInstructionData));}}
    #[test] fn missing_accounts(){let p=Pubkey::new_unique();assert_eq!(process_instruction(&p,&[],&[0;65]),Err(ProgramError::NotEnoughAccountKeys));}
    #[test] fn authority_and_account_guards(){
        let program=Pubkey::new_unique();let authority=Pubkey::new_unique();let (pda,_)=Pubkey::find_program_address(&[SEED,authority.as_ref()],&program);
        let owner=system_program::id();let mut al=0;let mut ad=[];let mut ml=0;let mut md=[0;SIZE];
        let unsigned=AccountInfo::new(&authority,false,false,&mut al,&mut ad,&owner,false,0);
        let account=AccountInfo::new(&pda,false,true,&mut ml,&mut md,&owner,false,0);
        assert_eq!(verify_accounts(&program,&unsigned,&account),Err(ProgramError::MissingRequiredSignature));
        let mut signed=unsigned.clone();signed.is_signer=true;
        assert!(verify_accounts(&program,&signed,&account).is_ok());
        let mut readonly=account.clone();readonly.is_writable=false;
        assert_eq!(verify_accounts(&program,&signed,&readonly),Err(ProgramError::InvalidArgument));
        let mut data=[0;49];data[0]=2;
        assert_eq!(process_instruction(&program,&[signed,account],&data),Err(ProgramError::IncorrectProgramId));
    }
}
