// 1) Crie um projeto Supabase e cole aqui a URL e a chave pública (anon/publishable).
// Nunca coloque a service_role key no navegador.
const SUPABASE_URL = "https://sarukxhtumlmbswcwctk.supabase.co/
";
const SUPABASE_ANON_KEY = "sb_publishable_OgenFLgYjY8uTBFsjmjRog_heFFDA48";
const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_ANON_KEY.startsWith("COLE_");
const $ = (id) => document.getElementById(id);
const brl = (n) => Number(n || 0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const pct = (n) => (n*100).toLocaleString("pt-BR",{maximumFractionDigits:2})+"%";
let client = null, session = null, signupMode = false, investments = [], editingId = null;

function dayCount(a,b){const [ay,am,ad]=a.split("-").map(Number),[by,bm,bd]=b.split("-").map(Number);return Math.round((Date.UTC(by,bm-1,bd)-Date.UTC(ay,am-1,ad))/86400000)}
function irRate(days){return days<=180?0.225:days<=360?0.20:days<=720?0.175:0.15}
// Percentual do rendimento bruto sujeito ao IOF em resgates entre 1 e 29 dias.
const IOF_RATES=[0,0.96,0.93,0.90,0.86,0.83,0.80,0.76,0.73,0.70,0.66,0.63,0.60,0.56,0.53,0.50,0.46,0.43,0.40,0.36,0.33,0.30,0.26,0.23,0.20,0.16,0.13,0.10,0.06,0.03];
function iofRate(days, applicable=true){return applicable&&days>0&&days<30?IOF_RATES[days]:0}
function taxFor(regime, days, customRate=0){
  if(regime==="exempt") return 0;
  if(regime==="custom") return Math.max(0,Math.min(1,Number(customRate)||0));
  return irRate(days);
}
function calculate(principal, annualRate, start, end, regime="regressive", customRate=0, iofApplicable=false){
  const days=dayCount(start,end);
  if(days<0) throw new Error("A data de vencimento precisa ser igual ou posterior à aplicação.");
  const gross=principal*(Math.pow(1+annualRate,days/365)-1);
  const iof=iofRate(days,iofApplicable), iofValue=gross*iof;
  // O IR incide sobre o rendimento que sobra após a dedução do IOF.
  const taxableProfit=Math.max(0,gross-iofValue);
  const tax=taxFor(regime,days,customRate), taxValue=taxableProfit*tax;
  const netProfit=gross-iofValue-taxValue;
  const netValue=principal+netProfit;
  return {days,gross,iof,iofValue,tax,taxValue,netProfit,netValue,monthly:days>0?netProfit/(days/30):0};
}
function dateBR(s){if(!s)return "—";const [y,m,d]=s.split("-");return `${d}/${m}/${y}`}
function todayISO(){return new Date().toISOString().slice(0,10)}
function effectiveStatus(x){if(x.status==="redeemed")return "redeemed";if(x.status==="matured"||x.maturity_date<todayISO())return "matured";return "active"}
function setMessage(id,msg,good=false){$(id).textContent=msg;$(id).className="message"+(good?" good":"")}
function selectedTax(){
  const type=$("investmentType").value;
  if(type==="LCI"||type==="LCA"||type==="Poupança") return {regime:"exempt",custom:0};
  if(type==="CDB"||type==="Tesouro Direto") return {regime:"regressive",custom:0};
  return {regime:$("otherTaxRegime").value,custom:Number($("customTaxRate").value)/100};
}
function updateTaxControls(){
  const other=$("investmentType").value==="Outro";
  $("otherTaxFields").classList.toggle("hidden",!other);
  $("customTaxWrap").classList.toggle("hidden",!other||$("otherTaxRegime").value!=="custom");
  refreshPreview();
}
function refreshPreview(){
  const p=Number($("principal").value),r=Number($("rate").value)/100,a=$("startDate").value,b=$("endDate").value;
  if(!(p>0)||!(r>=0)||!a||!b){$("liveCalc").textContent="Preencha os dados para visualizar a simulação.";return}
  try{const t=selectedTax(),iofApplicable=["CDB","Tesouro Direto"].includes($("investmentType").value),c=calculate(p,r,a,b,t.regime,t.custom,iofApplicable);$("liveCalc").innerHTML=`Prazo: <b>${c.days} dias</b> · IOF: <b>${pct(c.iof)}</b> · IR: <b>${pct(c.tax)}</b>${t.regime==="exempt"?" (isento)":t.regime==="custom"?" (alíquota informada)":" (regressivo)"}<br>Rendimento bruto: ${brl(c.gross)} · IOF estimado: ${brl(c.iofValue)} · IR estimado: ${brl(c.taxValue)}<br><strong>Resgate líquido: ${brl(c.netValue)} · Lucro líquido: ${brl(c.netProfit)}</strong>${iofApplicable&&c.days>0&&c.days<30?"<br><small>IOF aplicado conforme a tabela regressiva para resgate antes de 30 dias.</small>":""}`}catch(e){$("liveCalc").textContent=e.message}
}
["principal","rate","startDate","endDate"].forEach(id=>$(id).addEventListener("input",refreshPreview));
$("investmentType").addEventListener("change",updateTaxControls);
$("otherTaxRegime").addEventListener("change",updateTaxControls);
$("customTaxRate").addEventListener("input",refreshPreview);
$("startDate").value=new Date().toISOString().slice(0,10);
$("endDate").value=new Date(Date.now()+365*86400000).toISOString().slice(0,10);
refreshPreview();

if(!configured){$("configNotice").classList.remove("hidden");$("authPanel").classList.remove("hidden");$("authMessage").textContent="Configure o Supabase para ativar cadastro e login.";}
else{
  client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  client.auth.getSession().then(({data})=>{session=data.session;renderAuth();if(session)loadInvestments()});
  client.auth.onAuthStateChange((_event,s)=>{session=s;renderAuth();if(s)loadInvestments();else investments=[]});
}
function renderAuth(){
  const logged=!!session;
  $("authPanel").classList.toggle("hidden",logged);
  $("appPanel").classList.toggle("hidden",!logged);
  $("logoutBtn").classList.toggle("hidden",!logged);
}
$("toggleAuth").addEventListener("click",()=>{signupMode=!signupMode;$("authTitle").textContent=signupMode?"Criar sua conta":"Entrar na sua conta";$("authSubmit").textContent=signupMode?"Criar conta":"Entrar";$("toggleAuth").textContent=signupMode?"Já tenho uma conta":"Criar uma conta";$("password").autocomplete=signupMode?"new-password":"current-password";setMessage("authMessage","")});
$("authForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!client)return;
  const email=$("email").value.trim(),password=$("password").value;
  $("authSubmit").disabled=true;setMessage("authMessage","Aguarde...");
  const result=signupMode?await client.auth.signUp({email,password}):await client.auth.signInWithPassword({email,password});
  $("authSubmit").disabled=false;
  if(result.error){setMessage("authMessage",result.error.message);return}
  if(signupMode&&!result.data.session)setMessage("authMessage","Conta criada. Confirme seu e-mail para entrar.",true);
  else setMessage("authMessage","Acesso realizado.",true);
});
$("logoutBtn").addEventListener("click",async()=>{await client.auth.signOut()});

async function loadInvestments(){
  if(!client||!session)return;
  const body=$("investmentRows"), calendar=$("calendarBody"), distribution=$("institutionSummary");
  if(body) body.innerHTML='<tr><td colspan="12" class="muted">Carregando investimentos...</td></tr>';
  if(calendar) calendar.innerHTML='<tr><td class="muted">Carregando calendário...</td></tr>';
  if(distribution) distribution.innerHTML='<p class="muted">Carregando distribuição...</p>';
  try {
    const {data,error}=await client.from("investments").select("*").order("maturity_date",{ascending:true});
    if(error) throw error;
    investments=data||[];
    renderInvestments();
    loadTransactions();
    renderRedeemedInvestments();
  } catch(error) {
    const message=error?.message||"Não foi possível carregar os investimentos.";
    setMessage("formMessage",message);
    if(body) body.innerHTML=`<tr><td colspan="12" class="muted">Erro ao carregar: ${escapeHtml(message)}</td></tr>`;
    if(calendar) calendar.innerHTML=`<tr><td class="muted">Não foi possível montar o calendário: ${escapeHtml(message)}</td></tr>`;
    if(distribution) distribution.innerHTML=`<p class="muted">Não foi possível montar a distribuição: ${escapeHtml(message)}</p>`;
  }
}
$("investmentForm").addEventListener("submit",async e=>{
  e.preventDefault();if(!client||!session)return;
  const start=$("startDate").value,end=$("endDate").value;
  try{calculate(Number($("principal").value),Number($("rate").value)/100,start,end)}catch(err){setMessage("formMessage",err.message);return}
  const tax=selectedTax();
  const row={user_id:session.user.id,investment_type:$("investmentType").value,tax_regime:tax.regime,custom_tax_rate:tax.custom,asset:$("asset").value.trim(),institution:$("institution").value.trim(),issuer:$("issuer").value.trim(),principal:Number($("principal").value),annual_rate:Number($("rate").value)/100,start_date:start,maturity_date:end};
  const wasEditing=!!editingId;
  let result;
  if(editingId){
    result=await client.from("investments").update(row).eq("id",editingId).eq("user_id",session.user.id);
  }else{
    result=await client.from("investments").insert(row).select("id").single();
    if(!result.error && result.data?.id){
      const movement={user_id:session.user.id,investment_id:result.data.id,transaction_type:"application",amount:row.principal,transaction_date:row.start_date,description:"Aplicação inicial registrada pelo cadastro do investimento"};
      const movementResult=await client.from("transactions").insert(movement);
      if(movementResult.error){setMessage("formMessage","Investimento salvo, mas não foi possível registrar no histórico: "+movementResult.error.message);loadInvestments();return;}
    }
  }
  if(result.error){setMessage("formMessage",result.error.message);return}
  editingId=null;$("saveInvestmentBtn").textContent="Salvar investimento";$("cancelEditBtn").classList.add("hidden");
  e.target.reset();$("startDate").value=new Date().toISOString().slice(0,10);$("endDate").value=new Date(Date.now()+365*86400000).toISOString().slice(0,10);refreshPreview();setMessage("formMessage",wasEditing?"Investimento atualizado.":"Investimento salvo com sucesso.",true);loadInvestments();
});
