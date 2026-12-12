// 1) Crie um projeto Supabase e cole aqui a URL e a chave pública (anon/publishable).
// Nunca coloque a service_role key no navegador.
const SUPABASE_URL = "https://sarukxhtumlmbswcwctk.supabase.co/";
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
  e.target.reset();$("startDate").value=new Date().toISOString().slice(0,10);$("endDate").value=new Date(Date.now()+365*86400000);refreshPreview();setMessage("formMessage",wasEditing?"Investimento atualizado.":"Investimento salvo com sucesso.",true);loadInvestments();
});
$("cancelEditBtn").addEventListener("click",()=>{editingId=null;$("investmentForm").reset();$("startDate").value=new Date().toISOString().slice(0,10);$("endDate").value=new Date(Date.now()+365*86400000).toISOString().slice(0,10);$("saveInvestmentBtn").textContent="Salvar investimento";$("cancelEditBtn").classList.add("hidden");updateTaxControls();setMessage("formMessage","Edição cancelada.",true)});
function renderInvestments(){
  const calculated=investments.map(x=>{
    try {
      if(!x.start_date || !x.maturity_date || !/^\d{4}-\d{2}-\d{2}$/.test(x.start_date) || !/^\d{4}-\d{2}-\d{2}$/.test(x.maturity_date)) throw new Error("Data de aplicação ou vencimento ausente/inválida.");
      return {...x,calc:calculate(Number(x.principal),Number(x.annual_rate),x.start_date,x.maturity_date,x.tax_regime,Number(x.custom_tax_rate||0),["CDB","Tesouro Direto"].includes(x.investment_type)),calcError:null,effectiveStatus:effectiveStatus(x)};
    } catch(error) {const principal=Number(x.principal)||0;return {...x,calc:{days:0,iof:0,iofValue:0,tax:0,taxValue:0,gross:0,netProfit:0,netValue:principal,monthly:0},calcError:error.message,effectiveStatus:effectiveStatus(x)};}
  });
  const active=calculated.filter(x=>x.effectiveStatus!=="redeemed");
  const sum=(k)=>active.reduce((a,x)=>a+(Number(x[k])||0),0);
  $("totalInvested").textContent=brl(sum("principal"));
  $("totalNet").textContent=brl(active.reduce((a,x)=>a+x.calc.netValue,0));
  $("totalProfit").textContent=brl(active.reduce((a,x)=>a+x.calc.netProfit,0));
  $("monthlyYield").textContent=brl(active.reduce((a,x)=>a+x.calc.monthly,0));
  const institutionSelect=$("filterInstitution"), selectedInstitution=institutionSelect?.value||"";
  if(institutionSelect){
    const institutions=[...new Set(active.map(x=>(x.institution||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    institutionSelect.innerHTML='<option value="">Todas as instituições</option>'+institutions.map(name=>`<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
    institutionSelect.value=institutions.includes(selectedInstitution)?selectedInstitution:"";
  }
  const valueOf=id=>$(id)?.value?.trim()||"";
  const numFilter=id=>valueOf(id)===""?null:Number(valueOf(id));
  const assetTerm=valueOf("filterAsset").toLocaleLowerCase("pt-BR"), institutionTerm=valueOf("filterInstitution");
  const principalMin=numFilter("filterPrincipalMin"),principalMax=numFilter("filterPrincipalMax"),rateMin=numFilter("filterRateMin"),rateMax=numFilter("filterRateMax");
  const startFrom=valueOf("filterStartFrom"),startTo=valueOf("filterStartTo"),maturityFrom=valueOf("filterMaturityFrom"),maturityTo=valueOf("filterMaturityTo");
  const filtered=active.filter(x=>{
    const principal=Number(x.principal)||0,rate=(Number(x.annual_rate)||0)*100,asset=String(x.asset||"").toLocaleLowerCase("pt-BR"),institution=(x.institution||"").trim();
    return (!assetTerm||asset.includes(assetTerm))&&(!institutionTerm||institution===institutionTerm)&&
      (principalMin===null||principal>=principalMin)&&(principalMax===null||principal<=principalMax)&&
      (rateMin===null||rate>=rateMin)&&(rateMax===null||rate<=rateMax)&&
      (!startFrom||String(x.start_date||"")>=startFrom)&&(!startTo||String(x.start_date||"")<=startTo)&&
      (!maturityFrom||String(x.maturity_date||"")>=maturityFrom)&&(!maturityTo||String(x.maturity_date||"")<=maturityTo);
  });
  const tbody=$("investmentRows"), sortBy=$("activeSort")?.value||"date", open=filtered.sort((a,b)=>{
    if(sortBy==="name")return String(a.asset||"").localeCompare(String(b.asset||""),"pt-BR");
    if(sortBy==="principal")return (Number(b.principal)||0)-(Number(a.principal)||0);
    if(sortBy==="rate")return (Number(b.annual_rate)||0)-(Number(a.annual_rate)||0);
    if(sortBy==="startDate")return String(b.start_date||"").localeCompare(String(a.start_date||""));
    if(sortBy==="institution")return String(a.institution||"").localeCompare(String(b.institution||""),"pt-BR")||String(a.asset||"").localeCompare(String(b.asset||""),"pt-BR");
    return String(a.maturity_date||"").localeCompare(String(b.maturity_date||""));
  });
  const countLabel=$("investmentFilterCount");if(countLabel)countLabel.textContent=`Exibindo ${open.length} de ${active.length} investimentos ativos.`;
  if(!open.length)tbody.innerHTML='<tr><td colspan="12" class="muted">Nenhum investimento corresponde aos filtros selecionados.</td></tr>';
  else tbody.innerHTML=open.map(x=>{const matured=x.effectiveStatus==="matured";return `<tr><td><strong>${escapeHtml(x.asset)}</strong></td><td>${escapeHtml(x.institution)}</td><td>${brl(x.principal)}</td><td>${pct(x.annual_rate)}</td><td>${dateBR(x.maturity_date)}</td><td>${escapeHtml(x.investment_type||"—")}</td><td>${x.calcError?'<span class="muted">Dados incompletos</span>':x.calc.days+" dias"}</td><td>${pct(x.calc.iof)}</td><td>${pct(x.calc.tax)}</td><td><strong>${brl(x.calc.netValue)}</strong></td><td class="good">${brl(x.calc.netProfit)}</td><td><div class="row-actions">${matured?'<span class="status-chip">Aguardando resgate</span>':`<button class="edit" data-edit="${x.id}" type="button">Editar</button>`}<button class="redeem" data-redeem="${x.id}" type="button">Confirmar resgate</button></div></td></tr>`}).join("");
  tbody.querySelectorAll("[data-edit]").forEach(btn=>btn.addEventListener("click",()=>{
    const x=investments.find(item=>String(item.id)===btn.dataset.edit); if(!x)return;editingId=x.id;
    $("investmentType").value=x.investment_type||"CDB";$("otherTaxRegime").value=x.tax_regime||"regressive";$("customTaxRate").value=Number(x.custom_tax_rate||0)*100;
    updateTaxControls();$("asset").value=x.asset||"";$("institution").value=x.institution||"";$("issuer").value=x.issuer||"";$("principal").value=x.principal;$("rate").value=Number(x.annual_rate)*100;$("startDate").value=x.start_date;$("endDate").value=x.maturity_date;
    $("saveInvestmentBtn").textContent="Salvar alterações";$("cancelEditBtn").classList.remove("hidden");$("investmentForm").scrollIntoView({behavior:"smooth",block:"center"});setMessage("formMessage","Editando: "+x.asset,true);
  }));
  tbody.querySelectorAll("[data-redeem]").forEach(btn=>btn.addEventListener("click",()=>confirmRedemption(btn.dataset.redeem)));
  renderRedemptionCalendar(active.filter(x=>x.effectiveStatus==="active"&&!x.calcError));
  renderInstitutionDistribution(active);
  const groups={};active.forEach(x=>groups[x.institution]=(groups[x.institution]||0)+x.calc.netValue);
  const total=Object.values(groups).reduce((a,b)=>a+b,0);
  $("allocation").innerHTML=total?Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([name,value])=>`<div class="allocation-item"><div class="allocation-line"><strong>${escapeHtml(name)}</strong><span>${brl(value)} · ${pct(value/total)}</span></div><div class="bar"><i style="width:${Math.max(0,Math.min(100,value/total*100))}%"></i></div></div>`).join(""):'<p class="muted">Cadastre um investimento para visualizar a distribuição.</p>';
}
async function confirmRedemption(id){
  const x=investments.find(item=>String(item.id)===String(id));if(!x)return;
  const estimate=calculate(Number(x.principal),Number(x.annual_rate),x.start_date,todayISO()>=x.start_date?todayISO():x.maturity_date,x.tax_regime,Number(x.custom_tax_rate||0),["CDB","Tesouro Direto"].includes(x.investment_type)).netValue;
  const raw=prompt(`Confirme o valor efetivamente recebido no resgate de ${x.asset}.\nEstimativa do sistema: ${brl(estimate)}\n\nDigite o valor recebido (R$):`,estimate.toFixed(2).replace(".",","));
  if(raw===null)return;
  const normalized=raw.trim().includes(",")?raw.trim().replace(/\./g,"").replace(",","."):raw.trim();
  const amount=Number(normalized);
  if(!(amount>0)){alert("Informe um valor de resgate válido.");return;}
  if(!confirm(`Registrar resgate de ${brl(amount)} e mover ${x.asset} para Investimentos resgatados?`))return;
  const date=todayISO();
  const movement={user_id:session.user.id,investment_id:x.id,transaction_type:"full_redemption",amount,transaction_date:date,description:"Resgate total confirmado pelo usuário"};
  const inserted=await client.from("transactions").insert(movement);
  if(inserted.error){alert("Não foi possível registrar o resgate: "+inserted.error.message);return;}
  const updated=await client.from("investments").update({status:"redeemed",redeemed_amount:amount,redeemed_date:date}).eq("id",x.id).eq("user_id",session.user.id);
  if(updated.error){alert("O resgate foi registrado no histórico, mas não foi possível atualizar o status do investimento. Não repita o resgate. Erro: "+updated.error.message);return;}
  setMessage("formMessage","Resgate registrado e investimento arquivado.",true);loadInvestments();
}
function renderRedeemedInvestments(){
  const rows=investments.filter(x=>x.status==="redeemed").sort((a,b)=>$("redeemedSort")?.value==="name"?String(a.asset||"").localeCompare(String(b.asset||""),"pt-BR"):String(b.redeemed_date||"").localeCompare(String(a.redeemed_date||"")));
  const body=$("redeemedRows"),summary=$("redeemedSummary");if(!body||!summary)return;
  const total=rows.reduce((a,x)=>a+Number(x.redeemed_amount||0),0);
  summary.textContent=`${rows.length} investimento(s) resgatado(s) · Total efetivamente recebido: ${brl(total)}`;
  if(!rows.length){body.innerHTML='<tr><td colspan="7" class="muted">Nenhum investimento foi resgatado ainda.</td></tr>';return;}
  body.innerHTML=rows.map(x=>{const received=Number(x.redeemed_amount||0),profit=received-Number(x.principal||0);return `<tr><td><strong>${escapeHtml(x.asset)}</strong></td><td>${escapeHtml(x.institution)}</td><td>${brl(x.principal)}</td><td>${dateBR(x.start_date)}</td><td>${dateBR(x.redeemed_date)}</td><td><strong>${brl(received)}</strong></td><td class="${profit>=0?'good':'bad'}">${brl(profit)}</td></tr>`}).join("");
}
$("refreshRedeemedBtn")?.addEventListener("click",renderRedeemedInvestments);
$("redeemedSort")?.addEventListener("change",renderRedeemedInvestments);
$("activeSort")?.addEventListener("change",renderInvestments);
["filterAsset","filterInstitution","filterPrincipalMin","filterPrincipalMax","filterRateMin","filterRateMax","filterStartFrom","filterStartTo","filterMaturityFrom","filterMaturityTo"].forEach(id=>{
  const el=$(id);if(el)el.addEventListener(el.tagName==="SELECT"?"change":"input",renderInvestments);
});
$("clearInvestmentFilters")?.addEventListener("click",()=>{
  ["filterAsset","filterInstitution","filterPrincipalMin","filterPrincipalMax","filterRateMin","filterRateMax","filterStartFrom","filterStartTo","filterMaturityFrom","filterMaturityTo"].forEach(id=>{const el=$(id);if(el)el.value="";});renderInvestments();
});
function renderRedemptionCalendar(items){
  const head=$("calendarHead"),body=$("calendarBody"),foot=$("calendarFoot"),details=$("calendarDetails");
  if(!items.length){head.innerHTML="";body.innerHTML='<tr><td class="muted">Não há investimentos com datas válidas de aplicação e vencimento para montar o calendário.</td></tr>';foot.innerHTML="";details.textContent="Confira as datas dos investimentos cadastrados.";return}
  const currentYear=new Date().getFullYear();
  const lastYear=Math.max(currentYear,...items.map(x=>Number(x.maturity_date.slice(0,4))));
  const years=Array.from({length:Math.min(30,Math.max(1,lastYear-currentYear+1))},(_,i)=>currentYear+i);
  const months=["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const matrix={};years.forEach(y=>matrix[y]=Array.from({length:12},()=>[]));
  items.forEach(x=>{const d=new Date(x.maturity_date+"T12:00:00");const y=d.getFullYear(),m=d.getMonth();if(matrix[y])matrix[y][m].push(x)});
  head.innerHTML='<tr><th>Mês</th>'+years.map(y=>`<th>${y}</th>`).join("")+'</tr>';
  body.innerHTML=months.map((month,m)=>'<tr><th>'+month+'</th>'+years.map(y=>{const group=matrix[y][m],value=group.reduce((a,x)=>a+x.calc.netValue,0);return `<td>${value?`<button type="button" class="calendar-cell" data-calendar="${y}-${String(m+1).padStart(2,"0")}">${brl(value)}<small>${group.length} ${group.length===1?"investimento":"investimentos"}</small></button>`:'<span class="muted">—</span>'}</td>`}).join("")+'</tr>').join("");
  const annualTotals=years.map(y=>matrix[y].flat().reduce((a,x)=>a+x.calc.netValue,0));
  foot.innerHTML='<tr><th>Total anual</th>'+annualTotals.map(value=>`<th>${brl(value)}</th>`).join("")+'</tr>'+'<tr><th>Média mensal</th>'+annualTotals.map(value=>`<th>${brl(value/12)}</th>`).join("")+'</tr>';
  body.querySelectorAll('[data-calendar]').forEach(btn=>btn.addEventListener('click',()=>{
    const [year,month]=btn.dataset.calendar.split('-').map(Number),group=matrix[year][month-1];
    details.innerHTML=`<strong>${months[month-1]} de ${year}</strong><div class="table-wrap detail-table-wrap"><table><thead><tr><th>Investimento</th><th>Instituição</th><th>Vencimento</th><th>Resgate líquido estimado</th></tr></thead><tbody>${group.map(x=>`<tr><td>${escapeHtml(x.asset)}</td><td>${escapeHtml(x.institution)}</td><td>${dateBR(x.maturity_date)}</td><td><strong>${brl(x.calc.netValue)}</strong></td></tr>`).join("")}</tbody><tfoot><tr><th colspan="3">Total do mês</th><th>${brl(group.reduce((a,x)=>a+x.calc.netValue,0))}</th></tr></tfoot></table></div>`;
  }));
}
function renderInstitutionDistribution(items){
  const summary=$("institutionSummary"),tbody=$("institutionRows");
  const groups={};items.forEach(x=>{const name=(x.institution||"Não informado").trim()||"Não informado";if(!groups[name])groups[name]={count:0,principal:0,net:0};groups[name].count++;groups[name].principal+=Number(x.principal);groups[name].net+=x.calc.netValue});
  const rows=Object.entries(groups).sort((a,b)=>b[1].net-a[1].net),total=rows.reduce((a,[,v])=>a+v.net,0);
  if(!rows.length){summary.innerHTML='<p class="muted">Cadastre um investimento para visualizar a distribuição.</p>';tbody.innerHTML='<tr><td colspan="5" class="muted">Nenhum investimento cadastrado.</td></tr>';return}
  summary.innerHTML=rows.map(([name,v])=>`<article class="institution-card"><div class="institution-card-top"><strong>${escapeHtml(name)}</strong><span>${pct(total?v.net/total:0)}</span></div><strong class="institution-value">${brl(v.net)}</strong><div class="bar"><i style="width:${total?Math.max(0,Math.min(100,v.net/total*100)):0}%"></i></div><small>${v.count} ${v.count===1?"investimento":"investimentos"}</small></article>`).join("");
  tbody.innerHTML=rows.map(([name,v])=>`<tr><td><strong>${escapeHtml(name)}</strong></td><td>${v.count}</td><td>${brl(v.principal)}</td><td><strong>${brl(v.net)}</strong></td><td>${pct(total?v.net/total:0)}</td></tr>`).join("");
}
function escapeHtml(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
const transactionLabels={application:"Aplicação",contribution:"Aporte",partial_redemption:"Resgate parcial",full_redemption:"Resgate total",adjustment:"Ajuste"};
function loadTransactions(){
  if(!client||!session)return;
  const tbody=$("transactionRows"),summary=$("historySummary");
  if(!tbody)return;
  tbody.innerHTML='<tr><td colspan="6" class="muted">Carregando histórico...</td></tr>';
  client.from("transactions").select("id,transaction_type,amount,transaction_date,description,investment_id,investments(asset,institution)").eq("user_id",session.user.id).order("transaction_date",{ascending:false}).then(({data,error})=>{
    if(error){tbody.innerHTML=`<tr><td colspan="6" class="muted">Não foi possível carregar o histórico: ${escapeHtml(error.message)}</td></tr>`;summary.textContent="Verifique as permissões da tabela transactions no Supabase.";return;}
    const rows=data||[];
    rows.sort((a,b)=>$("historySort")?.value==="name"?String((Array.isArray(a.investments)?a.investments[0]:a.investments)?.asset||"").localeCompare(String((Array.isArray(b.investments)?b.investments[0]:b.investments)?.asset||""),"pt-BR"):String(b.transaction_date||"").localeCompare(String(a.transaction_date||"")));
    const totalApplications=rows.filter(x=>x.transaction_type==="application").reduce((sum,x)=>sum+Number(x.amount||0),0);
    summary.textContent=`${rows.length} movimentação(ões) registrada(s) · Aplicações registradas: ${brl(totalApplications)}`;
    if(!rows.length){tbody.innerHTML='<tr><td colspan="6" class="muted">Ainda não há movimentações registradas.</td></tr>';return;}
    tbody.innerHTML=rows.map(x=>{const type=x.transaction_type||"";const css=type.includes("redemption")?"redemption":type==="adjustment"?"adjustment":"";const inv=Array.isArray(x.investments)?x.investments[0]:x.investments;return `<tr><td>${dateBR(x.transaction_date)}</td><td><span class="history-type ${css}">${transactionLabels[type]||escapeHtml(type)}</span></td><td>${escapeHtml(inv?.asset||"Investimento não disponível")}</td><td>${escapeHtml(inv?.institution||"—")}</td><td><strong>${brl(x.amount)}</strong></td><td>${escapeHtml(x.description||"—")}</td></tr>`}).join("");
  });
}
$("refreshHistoryBtn")?.addEventListener("click",loadTransactions);
$("historySort")?.addEventListener("change",loadTransactions);

$("exportBtn").addEventListener("click",()=>{
  const head=["Tipo","Investimento","Instituição","Emissor","Valor aplicado","Taxa anual","Aplicação","Vencimento","Dias","IOF (%)","IOF (R$)","IR (%)","IR (R$)","Resgate líquido","Lucro líquido"];
  const rows=investments.filter(x=>x.status!=="redeemed").map(x=>{const c=calculate(Number(x.principal),Number(x.annual_rate),x.start_date,x.maturity_date,x.tax_regime,Number(x.custom_tax_rate||0),["CDB","Tesouro Direto"].includes(x.investment_type));return [x.investment_type,x.asset,x.institution,x.issuer,x.principal,x.annual_rate,x.start_date,x.maturity_date,c.days,c.iof,c.iofValue,c.tax,c.taxValue,c.netValue,c.netProfit]});
  const csv=[head,...rows].map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(";")).join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));a.download="meus-investimentos.csv";a.click();URL.revokeObjectURL(a.href);
});