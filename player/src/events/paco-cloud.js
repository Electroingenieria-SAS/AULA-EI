import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '../supabase.js'
import { isPacoFinalReviewer } from './paco-policy.js'

export async function loadOfficialPaco(userId) {
  const {data,error}=await supabase.from('aula_paco_2026_runs').select('snapshot,revision,completed,medals,trophy,elapsed_ms').eq('user_id',userId).eq('is_current',true).maybeSingle()
  if(error) throw error
  return data || null
}
export async function saveOfficialPaco(snapshot, revision) {
  if(snapshot?.v!==1 || snapshot?.run?.practice!==false) throw Error('Las pruebas no se guardan en la clasificación oficial.')
  const {data,error}=await supabase.rpc('paco_2026_save',{p_snapshot:snapshot,p_revision:revision})
  if(error) throw error
  return Number(data)
}
export async function loadPacoRanking(mode='final') {
  const {data,error}=await (mode===true||mode==='explore'||mode==='time' ? supabase.rpc('paco_2026_ranking',{p_explore:mode!=='time'}) : supabase.rpc('paco_2026_final_ranking'))
  if(error) throw error
  return data || []
}
export async function verifyPacoReviewer(profile,user,password) {
  if(!isPacoFinalReviewer(profile,user)||!user.email||!password) return false
  // Verify against Supabase Auth without replacing the existing MFA-protected session.
  // Credentials and the short-lived verification token are never persisted.
  const response=await fetch(SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:user.email,password}),cache:'no-store'})
  if(!response.ok)return false
  const data=await response.json()
  try{return data?.user?.id===user.id&&Boolean(data.access_token)}
  finally {
    if(data.access_token)await fetch(SUPABASE_URL+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+data.access_token},cache:'no-store'}).catch(()=>{})
  }
}

