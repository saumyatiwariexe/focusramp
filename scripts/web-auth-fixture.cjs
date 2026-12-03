const IDS={a:'11111111-1111-4111-8111-111111111111',b:'22222222-2222-4222-8222-222222222222'};
const PROJECT='https://focusramp-test.supabase.co';
function token(id){return Buffer.from(JSON.stringify({alg:'HS256'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:id,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.testsignature';}
function session(id,email){return {access_token:token(id),refresh_token:'refresh-'+id,expires_in:3600,user:{id,email}};}
async function configureAuth(context,{emailDeliveryEnabled=true}={}){
 const calls=[];let offline=false,revoked=false;
 await context.route('**/cloud-config.json',route=>offline?route.abort('internetdisconnected'):route.fulfill({json:{supabaseUrl:PROJECT,publishableKey:'sb_publishable_focusramp_fixture_only',emailDeliveryEnabled}}));
 await context.route(PROJECT+'/**',async route=>{
  if(offline)return route.abort('internetdisconnected');const req=route.request(),url=new URL(req.url()),body=req.postDataJSON()||{};calls.push({path:url.pathname,method:req.method(),body});
  if(url.pathname.endsWith('/authorize')){const target=new URL(url.searchParams.get('redirect_to'));target.hash='access_token='+token(IDS.a)+'&refresh_token=refresh-'+IDS.a+'&expires_in=3600&type=signup';return route.fulfill({status:302,headers:{location:target.href},body:''});}
  if(url.pathname.endsWith('/token')){if(url.searchParams.get('grant_type')==='refresh_token'){const id=body.refresh_token?.slice(8);return route.fulfill({json:session(id,id===IDS.b?'b@example.test':'a@example.test')});}if(body.password!=='TestPassword42!')return route.fulfill({status:400,json:{msg:'Invalid login credentials'}});const id=body.email==='b@example.test'?IDS.b:IDS.a;return route.fulfill({json:session(id,body.email)});}
  if(url.pathname.endsWith('/user')){if(revoked)return route.fulfill({status:401,json:{msg:'Session revoked'}});if(req.method()==='PUT')return route.fulfill({json:{}});let id;try{id=JSON.parse(Buffer.from(req.headers().authorization.split(' ')[1].split('.')[1],'base64url')).sub;}catch{return route.fulfill({status:401,json:{msg:'Invalid session'}});}return route.fulfill({json:{id,email:id===IDS.b?'b@example.test':'a@example.test'}});}
  if(url.pathname.endsWith('/signup'))return route.fulfill({json:{user:{id:IDS.a,email:body.email}}});
  if(url.pathname.includes('/rest/'))return route.fulfill({json:[]});
  return route.fulfill({json:{}});
 });
 return {calls,setOffline(value){offline=value;},setRevoked(value){revoked=value;},token,session,IDS};
}
async function login(page,email='a@example.test'){
 await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill('TestPassword42!');await page.locator('#auth-submit').click();await page.locator('body[data-auth=ready]').waitFor();await page.locator('#cloud-sign-out').waitFor({state:'attached'});
}
module.exports={configureAuth,login,IDS,token,session};
