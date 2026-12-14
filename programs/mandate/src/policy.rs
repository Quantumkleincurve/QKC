//! Pure policy state machine. Amounts are nominal integer units, not token balances.
use solana_program::program_error::ProgramError;

pub const SIZE: usize = 129;
const MAGIC: &[u8;8] = b"QKCMND01";
pub const MAX_UNITS: u64 = 1_000_000_000_000;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u32)]
pub enum PolicyError {
    InvalidPolicy = 6000, WrongPool, Paused, Expired, Replay,
    ActionLimit, PeakLimit, LifetimeLimit, ExcessReturn, Arithmetic,
}
impl From<PolicyError> for ProgramError {
    fn from(e: PolicyError) -> Self { ProgramError::Custom(e as u32) }
}
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Mandate {
    pub authority: [u8;32], pub pool: [u8;32],
    pub action: u64, pub peak: u64, pub lifetime: u64,
    pub current: u64, pub cumulative: u64, pub nonce: u64,
    pub expires_slot: u64, pub paused: bool,
}
pub fn read_u64(b: &[u8], at: usize) -> Result<u64, ProgramError> {
    Ok(u64::from_le_bytes(b.get(at..at+8).ok_or(ProgramError::InvalidInstructionData)?
        .try_into().map_err(|_| ProgramError::InvalidInstructionData)?))
}
impl Mandate {
    pub fn new(authority:[u8;32], pool:[u8;32], action:u64, peak:u64, lifetime:u64, expires_slot:u64, slot:u64) -> Result<Self,ProgramError> {
        let s=Self{authority,pool,action,peak,lifetime,current:0,cumulative:0,nonce:0,expires_slot,paused:false};
        s.validate()?;
        if expires_slot<=slot { return Err(PolicyError::Expired.into()); }
        Ok(s)
    }
    pub fn validate(&self)->Result<(),ProgramError>{
        if self.authority==[0;32] || self.pool==[0;32] || self.action==0 ||
           self.action>self.peak || self.peak>self.lifetime || self.lifetime>MAX_UNITS ||
           self.current>self.peak || self.current>self.cumulative || self.cumulative>self.lifetime ||
           self.expires_slot==0 {
            return Err(PolicyError::InvalidPolicy.into());
        }
        Ok(())
    }
    pub fn decode(b:&[u8])->Result<Self,ProgramError>{
        if b.len()!=SIZE || &b[..8]!=MAGIC || b[128]>1 {return Err(ProgramError::InvalidAccountData);}
        let s=Self{authority:b[8..40].try_into().unwrap(),pool:b[40..72].try_into().unwrap(),
            action:read_u64(b,72)?,peak:read_u64(b,80)?,lifetime:read_u64(b,88)?,
            current:read_u64(b,96)?,cumulative:read_u64(b,104)?,nonce:read_u64(b,112)?,
            expires_slot:read_u64(b,120)?,paused:b[128]==1};
        s.validate()?;Ok(s)
    }
    pub fn encode(&self,b:&mut[u8])->Result<(),ProgramError>{
        self.validate()?;
        if b.len()!=SIZE {return Err(ProgramError::InvalidAccountData);}
        b[..8].copy_from_slice(MAGIC);b[8..40].copy_from_slice(&self.authority);b[40..72].copy_from_slice(&self.pool);
        for (i,v) in [self.action,self.peak,self.lifetime,self.current,self.cumulative,self.nonce,self.expires_slot].iter().enumerate(){
            let at=72+i*8;b[at..at+8].copy_from_slice(&v.to_le_bytes());
        }
        b[128]=u8::from(self.paused);Ok(())
    }
    fn next_nonce(&self,nonce:u64)->Result<u64,ProgramError>{
        if nonce!=self.nonce{return Err(PolicyError::Replay.into());}
        self.nonce.checked_add(1).ok_or(PolicyError::Arithmetic.into())
    }
    pub fn reserve(&mut self,pool:[u8;32],amount:u64,nonce:u64,slot:u64)->Result<(),ProgramError>{
        let next=self.next_nonce(nonce)?;
        if pool!=self.pool{return Err(PolicyError::WrongPool.into());}
        if self.paused{return Err(PolicyError::Paused.into());}
        if slot>=self.expires_slot{return Err(PolicyError::Expired.into());}
        if amount==0||amount>self.action{return Err(PolicyError::ActionLimit.into());}
        let current=self.current.checked_add(amount).ok_or(PolicyError::Arithmetic)?;
        let cumulative=self.cumulative.checked_add(amount).ok_or(PolicyError::Arithmetic)?;
        if current>self.peak{return Err(PolicyError::PeakLimit.into());}
        if cumulative>self.lifetime{return Err(PolicyError::LifetimeLimit.into());}
        self.current=current;self.cumulative=cumulative;self.nonce=next;Ok(())
    }
    // Owner-declared release of a reservation. Not evidence of returned assets.
    // Allowed after expiry and pause; never replenishes lifetime allowance.
    pub fn release(&mut self,pool:[u8;32],amount:u64,nonce:u64)->Result<(),ProgramError>{
        let next=self.next_nonce(nonce)?;
        if pool!=self.pool{return Err(PolicyError::WrongPool.into());}
        if amount==0||amount>self.current{return Err(PolicyError::ExcessReturn.into());}
        self.current-=amount;self.nonce=next;Ok(())
    }
    pub fn set_paused(&mut self,value:bool,nonce:u64)->Result<(),ProgramError>{
        let next=self.next_nonce(nonce)?;self.paused=value;self.nonce=next;Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn state()->Mandate{Mandate::new([1;32],[2;32],40,60,100,1000,1).unwrap()}
    #[test] fn bad_limits(){assert!(Mandate::new([1;32],[2;32],61,60,100,1000,1).is_err());assert!(Mandate::new([1;32],[2;32],1,2,3,1,1).is_err());}
    #[test] fn encoding_roundtrip(){let s=state();let mut b=[0;SIZE];s.encode(&mut b).unwrap();assert_eq!(Mandate::decode(&b).unwrap(),s);b[128]=2;assert!(Mandate::decode(&b).is_err());}
    #[test] fn reserve_updates_both_counters(){let mut s=state();s.reserve([2;32],40,0,2).unwrap();assert_eq!((s.current,s.cumulative,s.nonce),(40,40,1));}
    #[test] fn action_limit(){let mut s=state();let before=s.clone();assert_eq!(s.reserve([2;32],41,0,2),Err(PolicyError::ActionLimit.into()));assert_eq!(s,before);}
    #[test] fn peak_limit(){let mut s=state();s.reserve([2;32],40,0,2).unwrap();assert_eq!(s.reserve([2;32],21,1,3),Err(PolicyError::PeakLimit.into()));assert_eq!(s.current,40);}
    #[test] fn lifetime_never_refills(){let mut s=state();for n in [0,2]{s.reserve([2;32],40,n,2).unwrap();s.release([2;32],40,n+1).unwrap();}assert_eq!(s.cumulative,80);assert_eq!(s.reserve([2;32],21,4,2),Err(PolicyError::LifetimeLimit.into()));}
    #[test] fn wrong_pool(){let mut s=state();assert_eq!(s.reserve([3;32],1,0,2),Err(PolicyError::WrongPool.into()));}
    #[test] fn nonce_replay(){let mut s=state();s.reserve([2;32],1,0,2).unwrap();assert_eq!(s.reserve([2;32],1,0,2),Err(PolicyError::Replay.into()));}
    #[test] fn expiry_boundary(){let mut s=state();assert_eq!(s.reserve([2;32],1,0,1000),Err(PolicyError::Expired.into()));}
    #[test] fn pause_blocks_reserve_but_not_release(){let mut s=state();s.reserve([2;32],10,0,2).unwrap();s.set_paused(true,1).unwrap();assert_eq!(s.reserve([2;32],1,2,2),Err(PolicyError::Paused.into()));s.release([2;32],10,2).unwrap();assert_eq!(s.cumulative,10);}
    #[test] fn over_release(){let mut s=state();assert_eq!(s.release([2;32],1,0),Err(PolicyError::ExcessReturn.into()));}
    #[test] fn nonce_overflow(){let mut s=state();s.nonce=u64::MAX;assert_eq!(s.set_paused(true,u64::MAX),Err(PolicyError::Arithmetic.into()));assert!(!s.paused);}
    #[test] fn corrupted_state(){let s=state();let mut b=[0;SIZE];s.encode(&mut b).unwrap();b[96..104].copy_from_slice(&61u64.to_le_bytes());assert!(Mandate::decode(&b).is_err());assert!(Mandate::decode(&b[..128]).is_err());}
}
