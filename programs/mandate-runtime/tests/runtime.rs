use qkc_mandate::{policy::{Mandate, PolicyError, SIZE}, process_instruction};
use solana_program_test::{processor, ProgramTest, ProgramTestContext};
use solana_sdk::{
 account::Account, instruction::{AccountMeta, Instruction, InstructionError},
 pubkey::Pubkey, signature::{Keypair, Signer}, system_instruction, system_program,
 transaction::{Transaction, TransactionError}, clock::Clock,
};
const SEED: &[u8] = b"qkc-mandate-v1";
fn pda(program: Pubkey, owner: Pubkey)->Pubkey{
 Pubkey::find_program_address(&[SEED,owner.as_ref()],&program).0
}
fn init(program:Pubkey,owner:Pubkey,state:Pubkey,pool:Pubkey,expiry:u64)->Instruction{
 let mut data=vec![0]; data.extend(pool.to_bytes());
 for v in [40u64,60,100,expiry]{data.extend(v.to_le_bytes());}
 Instruction{program_id:program,accounts:vec![AccountMeta::new(owner,true),AccountMeta::new(state,false),AccountMeta::new_readonly(system_program::id(),false)],data}
}
fn action(program:Pubkey,owner:Pubkey,state:Pubkey,pool:Pubkey,op:u8,nonce:u64,amount:u64)->Instruction{
 let mut data=vec![op];data.extend(nonce.to_le_bytes());data.extend(amount.to_le_bytes());data.extend(pool.to_bytes());
 Instruction{program_id:program,accounts:vec![AccountMeta::new_readonly(owner,true),AccountMeta::new(state,false)],data}
}
fn pause(program:Pubkey,owner:Pubkey,state:Pubkey,nonce:u64,value:bool)->Instruction{
 let mut data=vec![3];data.extend(nonce.to_le_bytes());data.push(value as u8);
 Instruction{program_id:program,accounts:vec![AccountMeta::new_readonly(owner,true),AccountMeta::new(state,false)],data}
}
async fn tx(ctx:&mut ProgramTestContext,ix:&[Instruction],extra:&[&Keypair])->Result<(),solana_program_test::BanksClientError>{
 let hash=ctx.get_new_latest_blockhash().await.unwrap();
 let mut signers=vec![&ctx.payer];signers.extend_from_slice(extra);
 let t=Transaction::new_signed_with_payer(ix,Some(&ctx.payer.pubkey()),&signers,hash);
 ctx.banks_client.process_transaction(t).await
}
async fn state(ctx:&mut ProgramTestContext,key:Pubkey,program:Pubkey)->Mandate{
 let a=ctx.banks_client.get_account(key).await.unwrap().unwrap();
 assert_eq!(a.owner,program);assert_eq!(a.data.len(),SIZE);Mandate::decode(&a.data).unwrap()
}
fn custom(e:solana_program_test::BanksClientError,index:u8,code:PolicyError){
 assert_eq!(e.unwrap(),TransactionError::InstructionError(index,InstructionError::Custom(code as u32)));
}
#[tokio::test]
async fn runtime_policy_and_atomicity(){
 let program=Pubkey::new_unique(); let pool=Pubkey::new_unique();
 let other=Keypair::new();let recipient=Pubkey::new_unique();
 let mut pt=ProgramTest::new("qkc_mandate",program,processor!(process_instruction));
 if std::env::var_os("QKC_TEST_SBF").is_some(){assert!(std::env::var_os("SBF_OUT_DIR").is_some());}
 pt.add_account(other.pubkey(),Account{lamports:10_000_000,data:vec![],owner:system_program::id(),executable:false,rent_epoch:0});
 pt.add_account(recipient,Account{lamports:10_000_000,data:vec![],owner:system_program::id(),executable:false,rent_epoch:0});
 let mut ctx=pt.start_with_context().await;
 let owner=ctx.payer.pubkey();let key=pda(program,owner);
 let slot=ctx.banks_client.get_sysvar::<Clock>().await.unwrap().slot;let expiry=slot+1000;
 // Pre-funded PDA must initialize through real system-program CPI.
 tx(&mut ctx,&[system_instruction::transfer(&owner,&key,1_000_000)],&[]).await.unwrap();
 tx(&mut ctx,&[init(program,owner,key,pool,expiry)],&[]).await.unwrap();
 let initial=state(&mut ctx,key,program).await;assert_eq!(initial.current,0);
 assert!(tx(&mut ctx,&[init(program,owner,key,pool,expiry)],&[]).await.is_err());
 assert_eq!(state(&mut ctx,key,program).await,initial);
 // A different signed authority cannot mutate this PDA.
 assert!(tx(&mut ctx,&[action(program,other.pubkey(),key,pool,1,0,1)],&[&other]).await.is_err());
 assert_eq!(state(&mut ctx,key,program).await,initial);
 let mut unsigned=action(program,owner,key,pool,1,0,1);
 unsigned.accounts[0]=AccountMeta::new_readonly(other.pubkey(),false);
 assert!(tx(&mut ctx,&[unsigned],&[]).await.is_err());
 // Atomic rollback of an earlier test-only SOL transfer on policy rejection.
 let before=ctx.banks_client.get_balance(recipient).await.unwrap();
 custom(tx(&mut ctx,&[system_instruction::transfer(&owner,&recipient,12345),action(program,owner,key,pool,1,0,41)],&[]).await.unwrap_err(),1,PolicyError::ActionLimit);
 assert_eq!(ctx.banks_client.get_balance(recipient).await.unwrap(),before);
 assert_eq!(state(&mut ctx,key,program).await,initial);
 // Reverse ordering: failed transfer rolls back an earlier reservation.
 assert!(tx(&mut ctx,&[action(program,owner,key,pool,1,0,40),system_instruction::transfer(&owner,&recipient,u64::MAX)],&[]).await.is_err());
 assert_eq!(state(&mut ctx,key,program).await,initial);
 tx(&mut ctx,&[action(program,owner,key,pool,1,0,40)],&[]).await.unwrap();
 custom(tx(&mut ctx,&[action(program,owner,key,pool,1,0,1)],&[]).await.unwrap_err(),0,PolicyError::Replay);
 custom(tx(&mut ctx,&[action(program,owner,key,pool,1,1,21)],&[]).await.unwrap_err(),0,PolicyError::PeakLimit);
 tx(&mut ctx,&[pause(program,owner,key,1,true)],&[]).await.unwrap();
 custom(tx(&mut ctx,&[action(program,owner,key,pool,1,2,1)],&[]).await.unwrap_err(),0,PolicyError::Paused);
 tx(&mut ctx,&[action(program,owner,key,pool,2,2,40),pause(program,owner,key,3,false)],&[]).await.unwrap();
 let s=state(&mut ctx,key,program).await;assert_eq!((s.current,s.cumulative,s.nonce),(0,40,4));
 tx(&mut ctx,&[action(program,owner,key,pool,1,4,40),action(program,owner,key,pool,2,5,40)],&[]).await.unwrap();
 custom(tx(&mut ctx,&[action(program,owner,key,pool,1,6,21)],&[]).await.unwrap_err(),0,PolicyError::LifetimeLimit);
 ctx.warp_to_slot(expiry+1).unwrap();
 custom(tx(&mut ctx,&[action(program,owner,key,pool,1,6,1)],&[]).await.unwrap_err(),0,PolicyError::Expired);
 let s=state(&mut ctx,key,program).await;assert_eq!((s.current,s.cumulative,s.nonce),(0,80,6));
 println!("QKC runtime: CPI initialization, authority, reinitialization, rollback in both directions, replay, peak, pause, lifetime and expiry verified");
}
