/* Leal Gestão — controle simples de imóveis de aluguel.
   Tudo fica salvo neste aparelho (localStorage). Para o inquilino ver em tempo real
   no celular dele e os avisos saírem sozinhos, liga-se a nuvem (ver LEIAME.md). */
(function () {
  "use strict";
  var CHAVE = "lealgestao_v2";
  var HOJE = semHora(new Date());

  // ---------- utilidades ----------
  function semHora(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function iso(d) { return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function data(s) { var a = s.split("-"); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function br(s) { if (!s) return "—"; var a = s.split("-"); return a[2] + "/" + a[1] + "/" + a[0]; }
  function somaDias(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function dif(a, b) { return Math.round((semHora(a) - semHora(b)) / 864e5); }
  function reais(v) { return "R$ " + Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function id() { return Math.random().toString(36).slice(2, 9); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(s, el) { return (el || document).querySelector(s); }
  function mesNome(ref) { var a = ref.split("-"); return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+a[1] - 1] + "/" + a[0]; }
  function vencDoMes(ano, mes, dia) { var ult = new Date(ano, mes + 1, 0).getDate(); return new Date(ano, mes, Math.min(dia, ult)); }
  function soNum(t) { return String(t || "").replace(/\D/g, ""); }

  // ---------- dados ----------
  var D;
  function carregar() {
    try { var x = JSON.parse(localStorage.getItem(CHAVE)); if (x && x.imoveis) return migrarSolicitacoes(migrar(x)); } catch (e) {}
    return exemplo();
  }
  function salvarLocal() { if (typeof NV !== "undefined" && NV.modoInq) return; try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { toast("Memória do aparelho cheia: apague fotos antigas."); } }
  function salvar() { salvarLocal(); if (typeof NV === "undefined") return; if (NV.modoInq) nvMudouInq(); else nvMudou(); }

  var MSG_PADRAO = {
    antes: "Olá, {nome}! Tudo bem? 😊\nPassando para lembrar que o aluguel do {imovel} vence no dia {data}, no valor de {valor}.\nPIX: {pix}\nQualquer dúvida, estou à disposição. Obrigado!\n{dono}",
    dia: "Bom dia, {nome}! Seu aluguel vence hoje, {data}.\nImóvel: {imovel}\nValor: {valor}\nPIX: {pix}\nSe já pagou, pode desconsiderar. Obrigado!\n{dono}",
    atraso: "Olá, {nome}. Tudo bem?\nSeu aluguel do {imovel} está vencido há {dias} dias (vencimento {data}), no valor de {valor}.\nPode me confirmar quando consegue acertar? Se já pagou, me mande o comprovante, por favor.\nPIX: {pix}\n{dono}",
    renovar: "Olá, {nome}! O contrato do {imovel} vence em {fim}. Preparei a renovação para você assinar pelo celular, sem precisar vir até aqui:\n{link}\nQualquer dúvida, é só chamar.\n{dono}"
  };

  D = carregar();

  function exemplo() {
    var nomes = [["Casa Rua das Acácias, 120", "Casa", "Centro"], ["Apto 201 · Ed. Primavera", "Apartamento", "Centro"], ["Casa Rua Goiás, 45", "Casa", "São Domingos"], ["Kitnet 3 · Rua Minas, 88", "Kitnet", "Boa Esperança"], ["Sala comercial 2 · Av. Brasil", "Comercial", "Centro"], ["Casa Rua Ipê, 310", "Casa", "Jardim Vitória"], ["Apto 102 · Ed. Primavera", "Apartamento", "Centro"], ["Kitnet 1 · Rua Minas, 88", "Kitnet", "Boa Esperança"], ["Casa Rua Bahia, 77", "Casa", "Brasil Novo"], ["Galpão · Rod. MG-188, km 2", "Comercial", "Distrito Industrial"], ["Kitnet 2 · Rua Minas, 88", "Kitnet", "Boa Esperança"], ["Casa Rua Paraná, 15", "Casa", "Santa Rita"]];
    var inq = ["Juliana Martins", "Carlos Eduardo Lima", "Fernanda Souza", "Pedro Henrique Alves", "Ótica Visão (Rafael Costa)", "Marina e Lucas Rocha", "Antônio Ferreira", "Beatriz Nunes", "Roberto Silva", "Agro Peças Ltda (Sérgio)", "", ""];
    var valores = [1400, 1100, 950, 600, 1800, 1350, 1050, 580, 900, 3500, 600, 1000];
    // deslocamento do vencimento em relação a hoje, para a demonstração mostrar de tudo
    var desloc = [3, 5, -8, -16, 12, 1, -2, 18, 0, 9, 0, 0];
    var atrasados = { 2: 1, 3: 1 }; // estes não pagaram o último vencido
    var d = { versao: 1, exemplo: true, imoveis: [], contratos: [], pagamentos: [], caixa: [], vistorias: [], chamados: [], avisos: [],
      ajustes: { negocio: "Leal Gestão", dono: "Leal Gestão Imobiliária", pix: "chave PIX de exemplo (troque em Ajustes)", cor: "#0f2a4a", logo: "", diasAntes: 5, avisoNoDia: true, diasDepois: [1, 5, 10], msgs: JSON.parse(JSON.stringify(MSG_PADRAO)) } };
    nomes.forEach(function (n, i) {
      var im = { id: "im" + (i + 1), nome: n[0], tipo: n[1], bairro: n[2], obs: "" };
      d.imoveis.push(im);
      if (!inq[i]) return;
      var venc = somaDias(HOJE, desloc[i]);
      var inicio = new Date(HOJE.getFullYear() - (i % 3 === 0 ? 1 : 0), HOJE.getMonth() - 4 - i, venc.getDate());
      var fim = somaDias(HOJE, i === 0 ? 25 : i === 6 ? 48 : 75 + i * 23);
      var c = { id: "ct" + (i + 1), imovelId: im.id, inquilino: inq[i], telefone: "3499" + (1000000 + i * 137731).toString().slice(0, 7), cpf: "", valor: valores[i], diaVenc: venc.getDate(), inicio: iso(inicio), fim: iso(fim), assinatura: i === 1 ? "aguardando" : "assinado", assinadoEm: i === 1 ? "" : iso(inicio), ativo: true };
      d.contratos.push(c);
    });
    gerarParcelas(d);
    d.pagamentos.forEach(function (p) {
      var dv = data(p.venc), c = d.contratos.filter(function (x) { return x.id === p.contratoId; })[0];
      var idx = +c.id.slice(2) - 1;
      if (dv < HOJE) {
        var ultimo = d.pagamentos.filter(function (q) { return q.contratoId === c.id && data(q.venc) < HOJE; }).sort(function (a, b) { return a.venc < b.venc ? 1 : -1; })[0];
        if (atrasados[idx] && ultimo.id === p.id) return;
        p.pagoEm = iso(somaDias(dv, (idx % 4) - 1)); p.valorPago = p.valor;
      }
    });
    d.caixa = [
      { id: id(), tipo: "saida", imovelId: "im3", categoria: "Manutenção", descricao: "Troca da resistência do chuveiro", valor: 85, data: iso(somaDias(HOJE, -3)) },
      { id: id(), tipo: "saida", imovelId: "im1", categoria: "Manutenção", descricao: "Pintura da parede da sala (rachadura)", valor: 420, data: iso(somaDias(HOJE, -12)) },
      { id: id(), tipo: "saida", imovelId: "im11", categoria: "IPTU", descricao: "IPTU parcela", valor: 64.3, data: iso(somaDias(HOJE, -6)) },
      { id: id(), tipo: "saida", imovelId: "im12", categoria: "Água e luz (vago)", descricao: "Conta de luz do imóvel vago", valor: 48.9, data: iso(somaDias(HOJE, -4)) },
      { id: id(), tipo: "saida", imovelId: "im10", categoria: "Manutenção", descricao: "Conserto do portão", valor: 260, data: iso(somaDias(HOJE, -20)) }
    ];
    d.vistorias = [
      { id: "vs1", imovelId: "im1", tipo: "Entrada do inquilino", data: d.contratos[0].inicio, obs: "Imóvel entregue limpo, pintado.", itens: [
        { id: id(), comodo: "Sala", problema: "Rachadura na parede ao lado da janela", foto: "", resolvido: true, resolvidoEm: iso(somaDias(HOJE, -12)), fotoDepois: "", custo: 420 },
        { id: id(), comodo: "Banheiro", problema: "Torneira da pia pingando", foto: "", resolvido: false, resolvidoEm: "", fotoDepois: "", custo: 0 }] },
      { id: "vs2", imovelId: "im3", tipo: "Vistoria de rotina", data: iso(somaDias(HOJE, -30)), obs: "", itens: [
        { id: id(), comodo: "Cozinha", problema: "Infiltração no teto perto da pia", foto: "", resolvido: false, resolvidoEm: "", fotoDepois: "", custo: 0 }] }
    ];
    d.chamados = [{ id: id(), contratoId: "ct6", texto: "A descarga do banheiro está vazando.", data: iso(somaDias(HOJE, -1)), status: "aberto" }];
    migrar(d); enriquecerExemplo(d); migrarSolicitacoes(d);
    d.solicitacoes.push({ id: id(), contratoId: "ct3", tipo: "Segunda via / pagamento", status: "andamento", lidaDono: true, lidaInq: false, mensagens: [
      { de: "inq", texto: "Boa tarde! Vou atrasar uns dias o aluguel deste mês, recebo dia 12. Pode ser?", data: iso(somaDias(HOJE, -6)) + "T14:20", foto: "" },
      { de: "dono", texto: "Boa tarde, Fernanda. Pode sim, sem problema. Só peço que me avise quando fizer o PIX.", data: iso(somaDias(HOJE, -6)) + "T15:02", foto: "" }] });
    var det = [[3, 2, 2, 140, 1400], [2, 1, 1, 68, 1100], [2, 1, 1, 90, 950], [1, 1, 0, 28, 600], [0, 1, 0, 45, 1800], [3, 2, 2, 160, 1350], [2, 1, 1, 68, 1050], [1, 1, 0, 26, 580], [2, 1, 1, 85, 900], [0, 2, 4, 600, 3500], [1, 1, 0, 28, 600], [2, 1, 1, 80, 1000]];
    d.imoveis.forEach(function (im, i) { var x = det[i]; im.quartos = x[0] || ""; im.banheiros = x[1]; im.vagas = x[2] || ""; im.area = x[3]; im.valorSugerido = x[4]; im.fotos = []; });
    return d;
  }

  // cria as parcelas de cada contrato, do início até o mês que vem
  function gerarParcelas(d) {
    d = d || D;
    d.contratos.forEach(function (c) {
      if (!c.chave) c.chave = chaveNova(); // chave secreta do link do inquilino
      if (!c.ativo) return;
      var ini = data(c.inicio), fim = data(c.fim);
      var limite = new Date(HOJE.getFullYear(), HOJE.getMonth() + 1, 1);
      for (var y = ini.getFullYear(), m = ini.getMonth(); new Date(y, m, 1) <= limite; m++) {
        if (m > 11) { m = 0; y++; }
        var v = vencDoMes(y, m, c.diaVenc);
        if (v < ini || v > fim) continue;
        var ref = y + "-" + p2(m + 1);
        var ja = d.pagamentos.some(function (p) { return p.contratoId === c.id && p.ref === ref; });
        if (!ja) d.pagamentos.push({ id: id(), contratoId: c.id, ref: ref, venc: iso(v), valor: c.valor, pagoEm: "", valorPago: 0 });
      }
    });
  }

  // ---------- consultas ----------
  function imovel(i) { return D.imoveis.filter(function (x) { return x.id === i; })[0]; }
  function contrato(i) { return D.contratos.filter(function (x) { return x.id === i; })[0]; }
  function contratoDo(imovelId) { return D.contratos.filter(function (c) { return c.imovelId === imovelId && c.ativo; })[0]; }
  function situacao(p) {
    if (p.pagoEm) return { cls: "pago", txt: "Pago em " + br(p.pagoEm), ordem: 9 };
    var n = dif(data(p.venc), HOJE);
    if (n < 0) return { cls: "atraso", txt: "Atrasado há " + (-n) + (n === -1 ? " dia" : " dias"), ordem: 0, dias: -n };
    if (n === 0) return { cls: "vence", txt: "Vence hoje", ordem: 1, dias: 0 };
    if (n <= D.ajustes.diasAntes) return { cls: "vence", txt: "Vence em " + n + (n === 1 ? " dia" : " dias"), ordem: 2, dias: n };
    return { cls: "futuro", txt: "Vence " + br(p.venc), ordem: 5, dias: n };
  }
  function abertas() { return D.pagamentos.filter(function (p) { var c = contrato(p.contratoId); return c && c.ativo && !p.pagoEm && dif(data(p.venc), HOJE) <= D.ajustes.diasAntes; }); }
  function ultimoAviso(pid) { var a = D.avisos.filter(function (x) { return x.pagamentoId === pid; }); return a[a.length - 1]; }

  // ---------- mensagens / WhatsApp ----------
  function preencher(modelo, p, extra) {
    var c = contrato(p.contratoId), im = imovel(c.imovelId), s = situacao(p);
    var t = modelo.replace(/{nome}/g, c.inquilino.split(" ")[0]).replace(/{imovel}/g, im.nome).replace(/{data}/g, br(p.venc))
      .replace(/{valor}/g, reais(p.valor)).replace(/{dias}/g, s.dias || 0).replace(/{pix}/g, D.ajustes.pix).replace(/{dono}/g, D.ajustes.dono);
    if (extra) Object.keys(extra).forEach(function (k) { t = t.split("{" + k + "}").join(extra[k]); });
    return t;
  }
  function linkZap(tel, texto) { var n = soNum(tel); if (n.length <= 11) n = "55" + n; return "https://wa.me/" + n + "?text=" + encodeURIComponent(texto); }
  function tipoAviso(p) { var s = situacao(p); return s.cls === "atraso" ? "atraso" : (s.dias === 0 ? "dia" : "antes"); }

  function abrirAviso(pid) {
    var p = D.pagamentos.filter(function (x) { return x.id === pid; })[0], c = contrato(p.contratoId), tipo = tipoAviso(p);
    var titulo = { antes: "Aviso amigável", dia: "Aviso do dia", atraso: "Cobrança educada" }[tipo];
    var texto = preencher(D.ajustes.msgs[tipo], p);
    modal("<h1>" + titulo + "</h1><p class='sub'>Para " + esc(c.inquilino) + " · " + esc(c.telefone) + "</p>" +
      "<label>Mensagem (pode mudar antes de enviar)</label><textarea id='txtAviso' style='min-height:190px'>" + esc(texto) + "</textarea>" +
      "<div class='botoes'><a class='btn zap grande' id='mandarZap' target='_blank' rel='noopener'>Enviar pelo WhatsApp</a></div>");
    var a = $("#mandarZap");
    function atualiza() { a.href = linkZap(c.telefone, $("#txtAviso").value); }
    atualiza(); $("#txtAviso").oninput = atualiza;
    a.onclick = function () { D.avisos.push({ id: id(), pagamentoId: p.id, tipo: tipo, data: iso(new Date()) }); salvar(); setTimeout(function () { fecharModal(); desenhar(); toast("Aviso registrado no histórico."); }, 300); };
  }

  // ---------- telas ----------
  var prePessoa = "";
  var aba = "inicio", filtroAlug = "atencao", buscaTxt = "";
  function desenhar() {
    aplicarMarca();
    var h = location.hash.replace("#", ""), partes = h.split("/");
    var q = new URLSearchParams(location.search);
    if (q.get("inquilino")) return telaPortal(q.get("inquilino"));
    if (q.get("assinar")) return telaAssinar(q.get("assinar"));
    if (D.ajustes.pin && sessionStorage.getItem("lg_ok") !== "1") return telaTrava();
    if (!D.ajustes.pin && !sessionStorage.getItem("lg_pulou")) return telaCriarSenha();
    aba = partes[0] || "inicio";
    document.querySelectorAll(".abas button").forEach(function (b) { var mapa = { imovel: "imoveis", vistoria: "vistorias", ficha: "inquilinos", contrato: "juridico", novocontrato: "juridico", solicitacao: "solicitacoes", recibos: "financeiro", caixa: "financeiro" }; b.classList.toggle("ativa", b.dataset.aba === aba || b.dataset.aba === mapa[aba]); });
    var t = { inicio: telaInicio, alugueis: telaAlugueis, imoveis: telaImoveis, imovel: telaImovel, vistorias: telaVistorias, vistoria: telaVistoria,  ajustes: telaAjustes, pendencias: telaPendencias, inquilinos: telaInquilinos, ficha: telaFicha, contrato: telaContrato, recibos: telaRecibos, solicitacoes: telaSolicitacoes, solicitacao: telaSolicitacao, mais: telaMais, novocontrato: telaNovoContrato, alertas: telaAlertas, juridico: telaJuridico, financeiro: telaFinanceiro, caixa: telaFinanceiro }[aba] || telaInicio;
    var TIT = { inicio: "Painel", alugueis: "Aluguéis", imoveis: "Imóveis", imovel: "Imóvel", inquilinos: "Inquilinos", ficha: "Ficha do inquilino", contrato: "Contrato de aluguel", novocontrato: "Novo contrato", alertas: "Alertas de WhatsApp", juridico: "Jurídico", financeiro: "Financeiro", vistorias: "Vistorias", vistoria: "Vistoria", caixa: "Caixa", recibos: "Recibos", solicitacoes: "Solicitações", solicitacao: "Solicitação", ajustes: "Ajustes", pendencias: "Pendências", mais: "Mais" };
    $("#topoTitulo").textContent = TIT[aba] || "Painel"; $("#topoData").textContent = HOJE.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    $("#tela").innerHTML = t(partes[1]);
    if (aba === "novocontrato") { ligarNovoContrato(); if (prePessoa && $("#nPes")) { $("#nPes").value = prePessoa; $("#nPes").onchange(); prePessoa = ""; } }
    var nl = naoLidasDono(); document.querySelectorAll("[data-badge]").forEach(function (e) { e.textContent = nl || ""; e.hidden = !nl; });
    ligar(); ligarNuvem(); nvStatus();
    window.scrollTo(0, 0);
  }

  function aplicarMarca() {
    var a = D.ajustes;
    document.documentElement.style.setProperty("--cor", a.cor);
    document.documentElement.style.setProperty("--cor-clara", clarear(a.cor));
    $("#nomeNegocio").textContent = a.negocio; document.title = a.negocio;
    $("#logo").innerHTML = a.logo ? "<img src='" + a.logo + "' alt=''>" : (a.negocio === "Leal Gestão" ? LOGO : esc(a.negocio.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase()));
    var m = document.querySelector("meta[name=theme-color]"); if (m) m.content = a.cor;
    if ($("#logoLat")) { $("#logoLat").innerHTML = $("#logo").innerHTML; $("#nomeLat").textContent = a.negocio; $("#donoLat").textContent = a.locadorNome && a.locadorNome !== "Proprietário de exemplo" ? a.locadorNome : a.dono; }
  }
  var LOGO = "<svg viewBox='0 0 64 64' style='width:100%;height:100%'><rect width='64' height='64' rx='14' fill='#0f2a4a'/><path d='M14 27 32 14l18 13' fill='none' stroke='#c9a45c' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/><text x='32' y='49' text-anchor='middle' font-family='Georgia,serif' font-size='22' font-weight='700' fill='#fff'>LG</text></svg>";
  function clarear(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; function f(x) { return Math.round(x + (255 - x) * 0.88); } return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")"; }

  function avatar(nome) {
    var n = String(nome || "?"), ini = n.replace(/\(.*\)/, "").trim().split(/\s+/), t = (ini[0][0] + (ini.length > 1 ? ini[ini.length - 1][0] : "")).toUpperCase();
    var h = 0; for (var i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360;
    var cores = ["#0f2a4a", "#1f5f8b", "#2d6a4f", "#7a5c2e", "#5b3f7a", "#8a3b3b", "#2f4858", "#6b4f2a"];
    return "<span class='avatar' style='background:" + cores[h % cores.length] + "'>" + esc(t) + "</span>";
  }
  function cartaoPagamento(p, mostrarImovel) {
    var c = contrato(p.contratoId), im = imovel(c.imovelId), s = situacao(p), av = ultimoAviso(p.id);
    var acoes = "";
    if (!p.pagoEm) {
      acoes = "<div class='acoes'><button class='btn zap' data-aviso='" + p.id + "'>" + (s.cls === "atraso" ? "Cobrar" : "Avisar") + "</button>" +
        "<button class='btn pri' data-pagar='" + p.id + "'>Recebi</button></div>";
    } else acoes = "<div class='acoes'><button class='btn' data-recibo='" + p.id + "'>Recibo</button><button class='btn leve' data-desfazer='" + p.id + "' title='Desfazer'>↺</button></div>";
    return "<div class='linha'><div class='info com-foto'>" + avatar(c.inquilino) + "<div><b>" + esc(c.inquilino) + "</b><span>" + (mostrarImovel !== false ? esc(im.nome) + " · " : "") + mesNome(p.ref) + " · " + reais(p.valor) +
      (av && !p.pagoEm ? " · avisado " + br(av.data).slice(0, 5) : "") + "</span></div></div><span class='selo " + s.cls + "'>" + s.txt + "</span>" + acoes + "</div>";
  }

  function telaInicio() {
    var ref = iso(HOJE).slice(0, 7);
    var doMes = D.pagamentos.filter(function (p) { return p.ref === ref && contrato(p.contratoId).ativo; });
    var previsto = doMes.reduce(function (s, p) { return s + p.valor; }, 0);
    var recebido = doMes.filter(function (p) { return p.pagoEm; }).reduce(function (s, p) { return s + (p.valorPago || p.valor); }, 0);
    var atras = D.pagamentos.filter(function (p) { return !p.pagoEm && data(p.venc) < HOJE; });
    var emAtraso = atras.reduce(function (s, p) { return s + p.valor; }, 0);
    var ocupados = D.contratos.filter(function (c) { return c.ativo; }).length;
    var lista = abertas().sort(function (a, b) { return situacao(a).ordem - situacao(b).ordem || (a.venc < b.venc ? -1 : 1); });
    var renov = D.contratos.filter(function (c) { return c.ativo && dif(data(c.fim), HOJE) <= 60; });
    var semAss = D.contratos.filter(function (c) { return c.ativo && c.assinatura !== "assinado"; });
    var chamados = abertasSol();
    var pend = [];
    D.vistorias.forEach(function (v) { v.itens.forEach(function (it) { if (!it.resolvido) pend.push({ v: v, it: it }); }); });
    var saud = HOJE.getHours ? (new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite") : "Olá";

    var ic = {
      cal: "<svg viewBox='0 0 24 24'><rect x='3' y='5' width='18' height='16' rx='2'/><path d='M3 10h18M8 3v4M16 3v4'/></svg>",
      ok: "<svg viewBox='0 0 24 24'><circle cx='12' cy='12' r='9'/><path d='m8 12 3 3 5-6'/></svg>",
      al: "<svg viewBox='0 0 24 24'><path d='M12 3 2 20h20z'/><path d='M12 10v4M12 17.5v.5'/></svg>",
      casa: "<svg viewBox='0 0 24 24'><path d='M4 21V9l8-5 8 5v12'/><path d='M9 21v-6h6v6'/></svg>" };
    var pct = previsto ? Math.round(recebido / previsto * 100) : 0, nIm = D.imoveis.length, oc = nIm ? Math.round(ocupados / nIm * 100) : 0;
    function kpi(cls, i, rot, val, sub) { return "<div class='kpi " + cls + "'><div class='ic'>" + i + "</div><small>" + rot + "</small><b>" + val + "</b><span>" + sub + "</span></div>"; }
    var h = (D.exemplo ? "<div class='nota'>Estes são <b>dados de exemplo</b> para você conhecer o sistema. Para começar de verdade: Ajustes › Começar do zero.</div>" : "") +
      "<div class='boas'><div><small>" + HOJE.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) + "</small><h1>" + saud + (D.ajustes.locadorNome && D.ajustes.locadorNome !== "Proprietário de exemplo" ? ", " + esc(D.ajustes.locadorNome.split(" ")[0]) : "") + "!</h1><p>Resumo dos seus " + nIm + " imóveis hoje.</p></div>" +
      "<div class='boas-acoes'><button class='btn' data-novoimovel>+ Cadastrar imóvel</button><button class='btn ouro' data-novocontratogeral>+ Novo contrato de aluguel</button></div></div>" +
      "<div class='kpis'>" + kpi("destaque", ic.cal, "A receber no mês", reais(previsto), doMes.length + " aluguéis em " + mesNome(ref)) + kpi("v", ic.ok, "Já recebido", reais(recebido), pct + "% do mês") +
      kpi("r", ic.al, "Em atraso", reais(emAtraso), atras.length ? atras.length + (atras.length > 1 ? " aluguéis vencidos" : " aluguel vencido") : "ninguém atrasado") + kpi("o", ic.casa, "Ocupação", oc + "%", ocupados + " alugados · " + (nIm - ocupados) + " vagos") + "</div>";

    h += "<div class='painel'><section>";
    h += "<div class='bloco'><div class='bloco-topo'><h3>Precisa da sua atenção</h3>" + (lista.length ? "<span class='contador'>" + lista.length + "</span>" : "") + "<a href='#alugueis'>Ver aluguéis ›</a></div>" +
      (lista.length ? "<div class='lista'>" + lista.map(function (p) { return cartaoPagamento(p); }).join("") + "</div>" : "<div class='tudo-ok'>✔ Nenhum aluguel vencendo nos próximos " + D.ajustes.diasAntes + " dias.</div>") + "</div>";
    h += "</section><aside>";
    h += "<div class='bloco'><div class='bloco-topo'><h3>Recebimento de " + mesNome(ref) + "</h3></div><div class='mes-num'><b>" + pct + "%</b><span>já entrou</span></div><div class='progresso'><i style='width:" + Math.min(100, pct) + "%'></i></div>" +
      "<div class='mes-linhas'><div><small>Recebido</small><b>" + reais(recebido) + "</b></div><div><small>Falta receber</small><b>" + reais(Math.max(0, previsto - recebido)) + "</b></div></div></div>";
    var r = 15.9155, dash = oc;
    h += "<div class='bloco'><div class='bloco-topo'><h3>Ocupação</h3><a href='#imoveis'>Imóveis ›</a></div><div class='ocup'><svg viewBox='0 0 36 36'><circle cx='18' cy='18' r='" + r + "' fill='none' stroke='#eceff4' stroke-width='4'/><circle cx='18' cy='18' r='" + r + "' fill='none' stroke='url(#gOc)' stroke-width='4' stroke-linecap='round' stroke-dasharray='" + dash + " " + (100 - dash) + "' transform='rotate(-90 18 18)'/><defs><linearGradient id='gOc'><stop offset='0' stop-color='#c9a45c'/><stop offset='1' stop-color='#0f2a4a'/></linearGradient></defs><text x='18' y='20.5' text-anchor='middle' font-size='7.5' font-weight='700' fill='#0f2a4a' style='stroke:none'>" + oc + "%</text></svg>" +
      "<ul><li><i style='background:#0f2a4a'></i>" + ocupados + " alugados</li><li><i style='background:#eceff4'></i>" + (nIm - ocupados) + " vagos</li><li><i style='background:#c9a45c'></i>" + reais(previsto) + "/mês</li></ul></div></div>";
    var semA = semAss.filter(function (c) { return renov.indexOf(c) < 0; }).length;
    var nAl = alertasDoDia().filter(function (x) { return !x.enviado; }).length;
    var itens = [["#alertas", "Alertas de WhatsApp para enviar hoje", nAl, "r"], ["#solicitacoes", "Solicitações dos inquilinos", chamados.length, "r"], ["#pendencias", "Contratos para renovar", renov.length, "a"], ["#pendencias", "Contratos sem assinatura", semA, "a"], ["#pendencias", "Manutenções pendentes", pend.length, "a"]].filter(function (x) { return x[2]; });
    h += "<div class='bloco'><div class='bloco-topo'><h3>Pendências</h3></div>" + (itens.length ? itens.map(function (x) { return "<a class='pend-lin' href='" + x[0] + "'>" + x[1] + "<b class='" + x[3] + "'>" + x[2] + "</b></a>"; }).join("") : "<div class='tudo-ok'>✔ Nada pendente.</div>") + "</div>";
    h += "</aside></div>";
    return h;
  }

  function telaPendencias() {
    var renov = D.contratos.filter(function (c) { return c.ativo && dif(data(c.fim), HOJE) <= 60; });
    var semAss = D.contratos.filter(function (c) { return c.ativo && c.assinatura !== "assinado" && renov.indexOf(c) < 0; });
    var chamados = [];
    var pend = []; D.vistorias.forEach(function (v) { v.itens.forEach(function (it) { if (!it.resolvido) pend.push({ v: v, it: it }); }); });
    var h = "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>Pendências</h1><p class='sub'>Contratos, pedidos e consertos que esperam por você.</p>";
    if (renov.length || semAss.length) {
      h += "<h2>Contratos</h2><div class='lista'>";
      renov.forEach(function (c) { var n = dif(data(c.fim), HOJE); h += "<div class='linha'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + esc(imovel(c.imovelId).nome) + "</span></div><span class='selo " + (n < 30 ? "atraso" : "vence") + "'>" + (n < 0 ? "Venceu há " + (-n) + " dias" : n === 0 ? "Vence hoje" : "Vence em " + n + " dias") + "</span><div class='acoes'><button class='btn pri' data-renovar='" + c.id + "'>Renovar</button></div></div>"; });
      semAss.forEach(function (c) { h += "<div class='linha'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + esc(imovel(c.imovelId).nome) + "</span></div><span class='selo vence'>Falta assinar</span><div class='acoes'><button class='btn zap' data-assinatura='" + c.id + "'>Mandar para assinar</button></div></div>"; });
      h += "</div>";
    }
    if (chamados.length) { h += "<h2>Pedidos dos inquilinos</h2><div class='lista'>"; chamados.forEach(function (x) { var c = contrato(x.contratoId); h += "<div class='linha'><div class='info'><b>" + esc(x.texto) + "</b><span>" + esc(c.inquilino) + " · " + esc(imovel(c.imovelId).nome) + " · " + br(x.data) + "</span></div><span></span><div class='acoes'><button class='btn' data-chamado='" + x.id + "'>Resolvido</button></div></div>"; }); h += "</div>"; }
    if (pend.length) { h += "<h2>Manutenções das vistorias</h2><div class='lista'>"; pend.forEach(function (o) { h += "<a class='linha' href='#vistoria/" + o.v.id + "'><div class='info'><b>" + esc(o.it.comodo) + ": " + esc(o.it.problema) + "</b><span>" + esc(imovel(o.v.imovelId).nome) + "</span></div><span class='selo vence'>Pendente</span><span class='seta'>›</span></a>"; }); h += "</div>"; }
    if (!renov.length && !semAss.length && !chamados.length && !pend.length) h += "<div class='vazio'>Nenhuma pendência. ✔</div>";
    return h;
  }

  function telaAlugueis() {
    var lista = D.pagamentos.filter(function (p) { var c = contrato(p.contratoId); return c && dif(data(p.venc), HOJE) <= 40; });
    var f = { atencao: function (p) { return !p.pagoEm && dif(data(p.venc), HOJE) <= D.ajustes.diasAntes; }, atrasados: function (p) { return !p.pagoEm && data(p.venc) < HOJE; },
      mes: function (p) { return p.ref === iso(HOJE).slice(0, 7); }, pagos: function (p) { return !!p.pagoEm; }, todos: function () { return true; } }[filtroAlug];
    var b = buscaTxt.toLowerCase();
    lista = lista.filter(f).filter(function (p) { if (!b) return true; var c = contrato(p.contratoId); return (c.inquilino + " " + imovel(c.imovelId).nome).toLowerCase().indexOf(b) >= 0; })
      .sort(function (a, c) { return situacao(a).ordem - situacao(c).ordem || (a.venc < c.venc ? 1 : -1); });
    var fs = [["atencao", "Vencendo e atrasados"], ["atrasados", "Só atrasados"], ["mes", "Deste mês"], ["pagos", "Pagos"], ["todos", "Todos"]];
    return "<h1>Aluguéis</h1><p class='sub'>Toque em <b>Recebi</b> quando o dinheiro cair. O app avisa quem está para vencer e quem atrasou.</p>" +
      "<input class='busca' id='busca' placeholder='Buscar inquilino ou imóvel' value='" + esc(buscaTxt) + "'>" +
      "<div class='filtros'>" + fs.map(function (x) { return "<button data-filtro='" + x[0] + "' class='" + (filtroAlug === x[0] ? "on" : "") + "'>" + x[1] + "</button>"; }).join("") + "</div>" +
      (lista.length ? "<div class='lista'>" + lista.map(function (p) { return cartaoPagamento(p); }).join("") + "</div>" : "<div class='vazio'>Nada aqui.</div>");
  }

  function telaImoveis() {
    var b = buscaTxt.toLowerCase();
    var lista = D.imoveis.filter(function (im) { var c = contratoDo(im.id); return !b || (im.nome + " " + im.bairro + " " + (c ? c.inquilino : "")).toLowerCase().indexOf(b) >= 0; });
    return "<div class='linha-topo'><h1>Imóveis (" + D.imoveis.length + ")</h1><button class='btn pri' data-novoimovel>+ Cadastrar imóvel</button></div>" +
      "<input class='busca' id='busca' placeholder='Buscar por endereço, bairro ou inquilino' value='" + esc(buscaTxt) + "'><div class='lista'>" +
      lista.map(function (im) {
        var c = contratoDo(im.id), atr = c && D.pagamentos.some(function (p) { return p.contratoId === c.id && !p.pagoEm && data(p.venc) < HOJE; });
        var selo = !c ? "<span class='selo futuro'>Vago</span>" : atr ? "<span class='selo atraso'>Aluguel atrasado</span>" : "<span class='selo pago'>Em dia</span>";
        return "<a class='linha' href='#imovel/" + im.id + "'><div class='info com-foto'><span class='thumb'>" + (im.fotos && im.fotos[0] ? "<img src='" + im.fotos[0] + "' alt=''>" : "<svg viewBox='0 0 24 24'><path d='M4 21V9l8-5 8 5v12'/><path d='M9 21v-6h6v6'/></svg>") + "</span><div><b>" + esc(im.nome) + "</b><span>" + esc(im.tipo) + " · " + esc(im.bairro) + (c ? " · " + esc(c.inquilino) + " · " + reais(c.valor) : "") + "</span></div></div>" + selo + "<span class='seta'>›</span></a>";
      }).join("") + "</div>";
  }

  function telaImovel(iid) {
    var im = imovel(iid); if (!im) return "<div class='vazio'>Imóvel não encontrado.</div>";
    var c = contratoDo(iid), h = "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='linha-topo'><div><h1>" + esc(im.nome) + "</h1><p class='sub' style='margin:0'>" + esc(im.tipo) + " · " + esc(im.bairro) + "</p></div><button class='btn' data-editarimovel='" + iid + "'>Editar</button></div>" + galeria(im) + fichaImovel(im) + "<h2>Locação</h2>";
    if (c) {
      var ass = { assinado: "<span class='selo pago'>Assinado " + br(c.assinadoEm) + "</span>", aguardando: "<span class='selo vence'>Aguardando assinatura</span>", nao: "<span class='selo futuro'>Não enviado</span>" }[c.assinatura] || "";
      h += "<div class='cartao'><div class='item'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + esc(c.telefone) + "</span></div>" + ass + "</div>" +
        "<table class='tabela' style='margin-top:8px'><tr><td>Aluguel</td><td>" + reais(c.valor) + "</td></tr><tr><td>Vence todo dia</td><td>" + c.diaVenc + "</td></tr><tr><td>Contrato</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr></table>" +
        "<div class='botoes'><a class='btn pri' href='#contrato/" + c.id + "'>Contrato</a><a class='btn' href='#ficha/" + c.pessoaId + "'>Ficha do inquilino</a><a class='btn' href='?inquilino=" + idLink(c) + "' target='_blank'>Ver como o inquilino vê</a><button class='btn zap' data-linkinq='" + c.id + "'>Mandar acesso ao inquilino</button><button class='btn' data-renovar='" + c.id + "'>Renovar</button><button class='btn' data-editarcontrato='" + c.id + "'>Editar</button><button class='btn perigo' data-encerrar='" + c.id + "'>Encerrar contrato</button></div></div>";
      h += "<h2>Pagamentos</h2>" + D.pagamentos.filter(function (p) { return p.contratoId === c.id && dif(data(p.venc), HOJE) <= 40; }).sort(function (a, b) { return a.venc < b.venc ? 1 : -1; }).slice(0, 6).map(function (p) { return "<div class='lista'>" + cartaoPagamento(p, false) + "</div>"; }).join("").replace(/<\/div><div class='lista'>/g, "");
    } else h += "<div class='vazio'>Imóvel vago.<div class='botoes' style='justify-content:center'><button class='btn pri' data-novocontrato='" + iid + "'>Alugar: fazer contrato</button></div></div>";
    var vs = D.vistorias.filter(function (v) { return v.imovelId === iid; });
    h += "<h2>Vistorias</h2>" + (vs.length ? "<div class='lista'>" + vs.map(cartaoVistoria).join("") + "</div>" : "") + "<button class='btn' data-novavistoria='" + iid + "'>+ Nova vistoria</button>";
    var gastos = D.caixa.filter(function (x) { return x.imovelId === iid; });
    var tot = gastos.reduce(function (s, x) { return s + (x.tipo === "saida" ? -x.valor : x.valor); }, 0);
    h += "<h2>Despesas deste imóvel</h2>" + (gastos.length ? "<div class='cartao'><table class='tabela'>" + gastos.map(function (x) { return "<tr><td>" + br(x.data) + " · " + esc(x.descricao) + "</td><td class='" + (x.tipo === "saida" ? "menos" : "mais") + "'>" + (x.tipo === "saida" ? "− " : "+ ") + reais(x.valor) + "</td></tr>"; }).join("") + "<tr><td><b>Total</b></td><td><b>" + (tot < 0 ? "− " : "") + reais(Math.abs(tot)) + "</b></td></tr></table></div>" : "<p class='sub'>Nenhuma despesa lançada.</p>") +
      "<div class='botoes'><button class='btn' data-lancar='" + iid + "'>+ Lançar despesa</button></div>";
    return h;
  }

  function cartaoVistoria(v) {
    var pend = v.itens.filter(function (i) { return !i.resolvido; }).length;
    return "<a class='linha' href='#vistoria/" + v.id + "'><div class='info'><b>" + esc(v.tipo) + "</b><span>" + esc(imovel(v.imovelId).nome) + " · " + br(v.data) + " · " + v.itens.length + " itens</span></div>" +
      (pend ? "<span class='selo vence'>" + pend + " pendente" + (pend > 1 ? "s" : "") + "</span>" : "<span class='selo pago'>Tudo resolvido</span>") + "<span class='seta'>›</span></a>";
  }
  function telaVistorias() {
    return "<div class='linha-topo'><h1>Vistorias</h1><button class='btn pri' data-novavistoria>+ Vistoria</button></div><p class='sub'>Registre com foto o que viu (ex.: rachadura na parede). Quando consertar, marque como resolvido com a foto de depois. Fica tudo guardado e o inquilino acompanha.</p>" +
      (D.vistorias.length ? D.vistorias.slice().sort(function (a, b) { return a.data < b.data ? 1 : -1; }).map(cartaoVistoria).join("").replace(/^/, "<div class='lista'>") + "</div>" : "<div class='vazio'>Nenhuma vistoria ainda.</div>");
  }
  function telaVistoria(vid) {
    var v = D.vistorias.filter(function (x) { return x.id === vid; })[0]; if (!v) return "<div class='vazio'>Vistoria não encontrada.</div>";
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>" + esc(v.tipo) + "</h1><p class='sub'>" + esc(imovel(v.imovelId).nome) + " · " + br(v.data) + (v.obs ? "<br>" + esc(v.obs) : "") + "</p>" +
      v.itens.map(function (it) {
        return "<div class='cartao'><div class='item'><div class='info'><b>" + esc(it.comodo) + "</b><span>" + esc(it.problema) + "</span></div><span class='selo " + (it.resolvido ? "pago'>Resolvido " + br(it.resolvidoEm) : "vence'>Pendente") + "</span></div>" +
          ((it.foto || it.fotoDepois) ? "<div class='antes-depois'>" + (it.foto ? "<figure><img src='" + it.foto + "' alt=''><figcaption>Antes</figcaption></figure>" : "<span></span>") + (it.fotoDepois ? "<figure><img src='" + it.fotoDepois + "' alt=''><figcaption>Depois</figcaption></figure>" : "") + "</div>" : "") +
          (it.custo ? "<p class='sub' style='margin:8px 0 0'>Custo do conserto: " + reais(it.custo) + "</p>" : "") +
          "<div class='botoes'>" + (it.resolvido ? "" : "<button class='btn pri' data-resolver='" + v.id + "|" + it.id + "'>Marcar como resolvido</button>") + "<button class='btn perigo' data-apagaritem='" + v.id + "|" + it.id + "'>Apagar</button></div></div>";
      }).join("") +
      "<button class='btn pri grande' data-novoitem='" + v.id + "'>+ Anotar item (com foto)</button><div class='botoes'><button class='btn' onclick='window.print()'>Imprimir / salvar PDF</button><button class='btn perigo' data-apagarvistoria='" + v.id + "'>Apagar vistoria</button></div>";
  }

  var mesCaixa = iso(HOJE).slice(0, 7);
  function telaCaixa() {
    var y = +mesCaixa.slice(0, 4), m = +mesCaixa.slice(5) - 1;
    var receb = D.pagamentos.filter(function (p) { return p.pagoEm && p.pagoEm.slice(0, 7) === mesCaixa; }).map(function (p) { var c = contrato(p.contratoId); return { data: p.pagoEm, descricao: "Aluguel " + mesNome(p.ref) + " · " + c.inquilino, valor: p.valorPago || p.valor, tipo: "entrada", auto: true }; });
    var mov = D.caixa.filter(function (x) { return x.data.slice(0, 7) === mesCaixa; });
    var todos = receb.concat(mov).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
    var ent = todos.filter(function (x) { return x.tipo === "entrada"; }).reduce(function (s, x) { return s + x.valor; }, 0);
    var sai = todos.filter(function (x) { return x.tipo === "saida"; }).reduce(function (s, x) { return s + x.valor; }, 0);
    var ant = iso(new Date(y, m - 1, 1)).slice(0, 7), prox = iso(new Date(y, m + 1, 1)).slice(0, 7);
    return "<div class='linha-topo'><h1>Caixa</h1><div class='botoes' style='margin:0'><a class='btn' href='#recibos'>Recibos</a><button class='btn pri' data-lancar>+ Lançar</button></div></div><p class='sub'>Entradas e saídas. Os aluguéis recebidos entram sozinhos.</p>" +
      "<div class='filtros'><button data-mes='" + ant + "'>‹</button><button class='on'>" + mesNome(mesCaixa) + "</button><button data-mes='" + prox + "'>›</button></div>" +
      "<div class='numeros' style='grid-template-columns:repeat(3,1fr)'><div class='num v'><small>Entrou</small><b>" + reais(ent) + "</b></div><div class='num r'><small>Saiu</small><b>" + reais(sai) + "</b></div><div class='num'><small>Sobrou</small><b>" + reais(ent - sai) + "</b></div></div>" +
      "<h2>Movimentos</h2>" + (todos.length ? "<div class='cartao'><table class='tabela'>" + todos.map(function (x) { return "<tr><td>" + br(x.data) + " · " + esc(x.descricao) + (x.imovelId ? "<br><small style='color:var(--suave)'>" + esc(imovel(x.imovelId) ? imovel(x.imovelId).nome : "") + " · " + esc(x.categoria) + "</small>" : "") + "</td><td class='" + (x.tipo === "saida" ? "menos" : "mais") + "'>" + (x.tipo === "saida" ? "− " : "+ ") + reais(x.valor) + (x.id ? " <button class='icone-btn' data-apagarcaixa='" + x.id + "' aria-label='Apagar'>×</button>" : "") + "</td></tr>"; }).join("") + "</table></div>" : "<div class='vazio'>Nenhum movimento neste mês.</div>") +
      "<div class='botoes'><button class='btn' onclick='window.print()'>Imprimir / salvar PDF</button><button class='btn' data-planilha>Baixar planilha (Excel)</button></div>";
  }

  function telaAjustes() {
    var a = D.ajustes;
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>Ajustes</h1>" +
      "<h2>Sua marca</h2><div class='cartao'><label>Nome do negócio</label><input id='aNegocio' value='" + esc(a.negocio) + "'><label>Como você assina as mensagens</label><input id='aDono' value='" + esc(a.dono) + "'>" +
      "<div class='duas'><div><label>Cor principal</label><input type='color' id='aCor' value='" + a.cor + "' style='height:46px;padding:4px'></div><div><label>Logo</label><input type='file' id='aLogo' accept='image/*'></div></div>" +
      "<label>Seu WhatsApp (o inquilino manda o comprovante para ele)</label><input id='aTel' inputmode='tel' value='" + esc(a.telefone || "") + "'><label>Chave PIX para receber</label><input id='aPix' value='" + esc(a.pix) + "'></div>" +
      "<h2>Dados do locador (saem no contrato e no recibo)</h2><div class='cartao'><label>Nome completo ou razão social</label><input id='aLocNome' value='" + esc(a.locadorNome) + "'><div class='duas'><div><label>CPF ou CNPJ</label><input id='aLocDoc' value='" + esc(a.locadorDoc) + "'></div><div><label>Cidade-UF</label><input id='aCidade' value='" + esc(a.cidade) + "'></div></div><label>Endereço</label><input id='aLocEnd' value='" + esc(a.locadorEndereco) + "'></div>" +
      "<h2>Senha de acesso</h2><div class='cartao'><label>Senha para abrir o painel (deixe vazio para não pedir)</label><input id='aPin' type='password' inputmode='numeric' value='" + esc(a.pin) + "' autocomplete='new-password'><p class='sub' style='margin:8px 0 0'>O painel é particular: com senha, ninguém que pegar o aparelho vê seus dados. Os links dos inquilinos continuam abrindo só a parte deles.</p></div>" +
      "<h2>Avisos automáticos</h2><div class='cartao'><label>Avisar quantos dias antes de vencer</label><input type='number' id='aDias' min='1' max='15' value='" + a.diasAntes + "'>" +
      "<label class='check'><input type='checkbox' id='aDia' " + (a.avisoNoDia ? "checked" : "") + "> Avisar também no dia do vencimento</label>" +
      "<label>Cobrar depois de vencido (dias, separados por vírgula)</label><input id='aDepois' value='" + a.diasDepois.join(", ") + "'>" +
      "<label>Mensagem antes de vencer</label><textarea id='mAntes'>" + esc(a.msgs.antes) + "</textarea><label>Mensagem no dia</label><textarea id='mDia'>" + esc(a.msgs.dia) + "</textarea>" +
      "<label>Mensagem de atraso</label><textarea id='mAtraso'>" + esc(a.msgs.atraso) + "</textarea><label>Mensagem de renovação</label><textarea id='mRenovar'>" + esc(a.msgs.renovar) + "</textarea>" +
      "<p class='sub'>Use {nome}, {imovel}, {data}, {valor}, {dias}, {pix} e {dono}: o app troca pelos dados de cada inquilino.</p></div>" +
      "<button class='btn pri grande' data-salvarajustes>Salvar</button>" +
      "<h2>Ajuda</h2><div class='cartao'><a class='btn' href='manual.html' target='_blank'>Abrir o manual de uso</a></div>" +
      blocoNuvem() + "<h2>Seus dados</h2><div class='cartao'><p class='sub'>" + (nvOn() && NV.sessao ? "Os dados ficam neste aparelho e no banco de dados na nuvem. Se quiser, baixe também uma cópia para guardar." : "Os dados ficam guardados neste aparelho. Faça uma cópia de vez em quando.") + "</p><div class='botoes'><button class='btn' data-copia>Baixar cópia de segurança</button><label class='btn' style='margin:0'>Restaurar cópia<input type='file' id='restaurar' accept='.json' hidden></label>" +
      "<button class='btn perigo' data-zerar>Começar do zero</button></div></div>";
  }

  // ---------- portal do inquilino ----------
  function telaPortal(cid) {
    document.body.classList.add("portal"); $("#abas").hidden = true; $("#btnAjustes").hidden = true;
    var c = contratoLink(cid);
    if (!c) { $("#tela").innerHTML = "<div class='vazio'>Link inválido. Peça um novo ao proprietário.</div>"; return; }
    var im = imovel(c.imovelId);
    var ps = D.pagamentos.filter(function (p) { return p.contratoId === c.id && dif(data(p.venc), HOJE) <= 40; }).sort(function (a, b) { return a.venc < b.venc ? 1 : -1; });
    var prox = ps.filter(function (p) { return !p.pagoEm; }).sort(function (a, b) { return a.venc < b.venc ? -1 : 1; })[0];
    var vs = D.vistorias.filter(function (v) { return v.imovelId === im.id; });
    $("#subtitulo").textContent = "Área do inquilino";
    var h = "<p class='sub'>Olá, " + esc(c.inquilino.split(" ")[0]) + ". Aqui você acompanha seu aluguel em " + esc(im.nome) + ".</p>";
    if (prox) { var s = situacao(prox); h += "<div class='portal-topo'><small>" + (s.cls === "atraso" ? "Aluguel em aberto" : "Próximo aluguel") + "</small><b>" + reais(prox.valor) + "</b><small>Vencimento " + br(prox.venc) + " · " + s.txt + "</small></div>" +
      "<div class='cartao'><label style='margin-top:0'>PIX para pagamento</label><input readonly value='" + esc(D.ajustes.pix) + "' id='pixInq'><div class='botoes'><button class='btn pri' data-copiarpix>Copiar PIX</button><a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(D.ajustes.telefone || "", "Olá! Segue o comprovante do aluguel de " + mesNome(prox.ref) + " (" + im.nome + ").") + "'>Enviar comprovante</a></div></div>"; }
    else h += "<div class='portal-topo'><small>Situação</small><b>Tudo em dia ✔</b><small>Obrigado!</small></div>";
    var solId = new URLSearchParams(location.search).get("sol");
    var minhas = D.solicitacoes.filter(function (x) { return x.contratoId === c.id; });
    if (solId) { var so = minhas.filter(function (x) { return x.id === solId; })[0]; if (so) { if (!so.lidaInq) { so.lidaInq = true; salvar(); } $("#tela").innerHTML = "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='linha-topo'><h1>" + esc(so.tipo) + "</h1>" + seloSol(so) + "</div>" + htmlConversa(so, true); ligar(); return; } }
    h += "<h2>Fale com o proprietário</h2><div class='cartao'>" + (minhas.length ? "<div class='lista' style='box-shadow:none'>" + minhas.slice().reverse().map(function (x) { var u = x.mensagens[x.mensagens.length - 1]; return "<button class='linha linha-btn' data-abrirsol='" + x.id + "'><div class='info'><b>" + (!x.lidaInq ? "<i class='ponto'></i>" : "") + esc(x.tipo) + "</b><span>" + esc(u.texto).slice(0, 60) + " · " + quando(u.data) + "</span></div>" + seloSol(x) + "</button>"; }).join("") + "</div>" : "") +
      "<label>Assunto</label><select id='tipoSol'>" + TIPOS_SOL.map(function (t) { return "<option>" + t + "</option>"; }).join("") + "</select><label>Mensagem</label><textarea id='txtSol' placeholder='Ex.: a torneira da cozinha está pingando'></textarea>" +
      "<div class='botoes'><label class='btn'>📷 Foto<input type='file' id='fotoMsg' accept='image/*' hidden></label><button class='btn pri' data-novasol='" + c.id + "'>Enviar ao proprietário</button></div><div class='fotos' id='prevMsg'></div></div>";
    h += "<h2>Meus pagamentos</h2><div class='lista'>" + ps.slice(0, 8).map(function (p) { var s = situacao(p); return "<div class='linha'><div class='info'><b>" + mesNome(p.ref) + "</b><span>" + reais(p.valorPago || p.valor) + "</span></div><span class='selo " + s.cls + "'>" + s.txt + "</span>" + (p.pagoEm ? "<div class='acoes'><button class='btn' data-reciboinq='" + p.id + "'>Recibo</button></div>" : "") + "</div>"; }).join("") + "</div>";
    h += "<h2>Meu contrato</h2><div class='cartao'><table class='tabela'><tr><td>Vigência</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr><tr><td>Vencimento</td><td>todo dia " + c.diaVenc + "</td></tr><tr><td>Assinatura</td><td>" + (c.assinatura === "assinado" ? "Assinado em " + br(c.assinadoEm) : "<a href='?assinar=" + idLink(c) + "'>Assinar agora</a>") + "</td></tr></table><div class='botoes'><button class='btn' data-vercontrato='" + c.id + "'>Ler o contrato</button></div></div>";
    h += "<h2>Vistoria e manutenções</h2>" + (vs.length ? vs.map(function (v) { return "<div class='cartao'><b>" + esc(v.tipo) + " · " + br(v.data) + "</b>" + v.itens.map(function (it) { return "<div class='item' style='margin-top:8px'><div class='info'><span>" + esc(it.comodo) + ": " + esc(it.problema) + "</span></div><span class='selo " + (it.resolvido ? "pago'>Resolvido" : "vence'>Em andamento") + "</span></div>"; }).join("") + "</div>"; }).join("") : "<p class='sub'>Nenhuma vistoria registrada.</p>");
    $("#tela").innerHTML = h; ligar();
  }

  // ---------- assinatura eletrônica ----------
  function telaAssinar(cid) {
    document.body.classList.add("portal"); $("#abas").hidden = true; $("#btnAjustes").hidden = true;
    var c = contratoLink(cid); if (!c) { $("#tela").innerHTML = "<div class='vazio'>Link inválido.</div>"; return; }
    var im = imovel(c.imovelId);
    $("#subtitulo").textContent = "Assinatura do contrato";
    if (c.assinatura === "assinado") { $("#tela").innerHTML = "<div class='portal-topo'><small>Contrato</small><b>Assinado ✔</b><small>em " + br(c.assinadoEm) + " por " + esc(c.assinadoPor || c.inquilino) + "</small></div><a class='btn' href='?inquilino=" + idLink(c) + "'>Ir para a área do inquilino</a>"; return; }
    $("#tela").innerHTML = "<h1>Contrato de locação</h1><p class='sub'>Leia o contrato e assine pelo celular.</p><div class='cartao folha rolagem'>" + textoContrato(c) + "</div><div class='cartao'><table class='tabela'><tr><td>Imóvel</td><td>" + esc(im.nome) + "</td></tr><tr><td>Locatário</td><td>" + esc(c.inquilino) + "</td></tr><tr><td>Aluguel</td><td>" + reais(c.valor) + "</td></tr><tr><td>Vencimento</td><td>todo dia " + c.diaVenc + "</td></tr><tr><td>Vigência</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr></table></div>" +
      "<label>Seu nome completo</label><input id='assNome' value='" + esc(c.inquilino) + "'><label>CPF</label><input id='assCpf' inputmode='numeric' value='" + esc(c.cpf || "") + "'><label>Assine com o dedo</label><canvas class='assinatura' id='tela-ass'></canvas>" +
      "<div class='botoes'><button class='btn' id='limparAss'>Limpar</button></div><label class='check'><input type='checkbox' id='assOk'> Li e concordo com o contrato</label><button class='btn pri grande' id='confirmaAss'>Assinar contrato</button>" +
      "<p class='sub' style='margin-top:12px'>Ficam registrados data, hora e aparelho da assinatura.</p>";
    var cv = $("#tela-ass"), ctx = cv.getContext("2d"), des = false, riscou = false;
    function tam() { var r = cv.getBoundingClientRect(); cv.width = r.width * 2; cv.height = r.height * 2; ctx.scale(2, 2); ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.strokeStyle = "#13233a"; }
    tam();
    function pos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    cv.onpointerdown = function (e) { des = true; riscou = true; var q = pos(e); ctx.beginPath(); ctx.moveTo(q[0], q[1]); cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) { if (!des) return; var q = pos(e); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    cv.onpointerup = function () { des = false; };
    $("#limparAss").onclick = function () { ctx.clearRect(0, 0, cv.width, cv.height); riscou = false; };
    $("#confirmaAss").onclick = function () {
      if (!$("#assOk").checked) return toast("Marque que leu e concorda.");
      if (!riscou) return toast("Faça sua assinatura no quadro.");
      c = contratoLink(cid) || c; // os dados podem ter sido atualizados enquanto a pessoa assinava
      c.assinatura = "assinado"; c.assinadoEm = iso(new Date()); c.assinadoPor = $("#assNome").value; c.cpf = $("#assCpf").value;
      c.assinaturaImg = cv.toDataURL("image/png"); var pe = pessoa(c.pessoaId); if (pe && !pe.cpf) pe.cpf = c.cpf; c.assinaturaRegistro = new Date().toLocaleString("pt-BR") + " · " + navigator.userAgent.slice(0, 80);
      salvar(); telaAssinar(cid); toast("Contrato assinado. Obrigado!");
    };
  }


  // ---------- pessoas (fichas), migração ----------
  function pessoa(i) { return D.pessoas.filter(function (x) { return x.id === i; })[0]; }
  function novaPessoa(nome, tel, cpf) { return { id: id(), nome: nome || "", telefone: tel || "", cpf: cpf || "", rg: "", nascimento: "", estadoCivil: "", nacionalidade: "brasileiro(a)", profissao: "", renda: "", email: "", enderecoAnterior: "", obs: "", fiador: { nome: "", cpf: "", telefone: "", endereco: "" }, docs: [] }; }
  function migrar(d) {
    if (!d.pessoas) d.pessoas = [];
    d.contratos.forEach(function (c) {
      if (!c.pessoaId) { var p = d.pessoas.filter(function (x) { return x.nome === c.inquilino; })[0]; if (!p) { p = novaPessoa(c.inquilino, c.telefone, c.cpf); d.pessoas.push(p); } c.pessoaId = p.id; }
      if (!c.garantia) c.garantia = "Sem garantia"; if (!c.indice) c.indice = "IGP-M"; if (c.multa == null) c.multa = 10;
      if (!c.finalidade) { var im = d.imoveis.filter(function (x) { return x.id === c.imovelId; })[0]; c.finalidade = im && im.tipo === "Comercial" ? "Comercial" : "Residencial"; }
      if (c.caucao == null) c.caucao = 0; if (c.extras == null) c.extras = "";
    });
    var a = d.ajustes;
    ["locadorNome", "locadorDoc", "locadorEndereco", "pin"].forEach(function (k) { if (a[k] == null) a[k] = ""; });
    if (!a.cidade) a.cidade = "Coromandel-MG"; if (!a.proxRecibo) a.proxRecibo = 1;
    return d;
  }
  function enriquecerExemplo(d) {
    var prof = ["Professora", "Técnico em informática", "Enfermeira", "Estudante", "Comerciante", "Servidores públicos", "Aposentado", "Atendente", "Motorista", "Empresa"];
    d.pessoas.forEach(function (p, i) {
      p.profissao = prof[i] || ""; p.renda = [4200, 3800, 3500, 1900, 9000, 7500, 3200, 2100, 3100, 25000][i] || "";
      p.email = p.nome.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "") + "@exemplo.com"; p.estadoCivil = i % 2 ? "casado(a)" : "solteiro(a)";
      p.obs = i === 2 ? "Costuma pagar depois do dia 10. Combinar lembrete." : "";
    });
    d.pessoas[0].fiador = { nome: "Maria Aparecida Martins", cpf: "", telefone: "34998887766", endereco: "Rua Goiás, 210, Centro" };
    d.contratos[0].garantia = "Fiador"; d.contratos[3].garantia = "Caução"; d.contratos[3].caucao = 1200;
    d.ajustes.locadorNome = "Proprietário de exemplo"; d.ajustes.locadorEndereco = "Coromandel-MG";
  }

  // ---------- número por extenso ----------
  function extenso(v) {
    var u = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
    var dz = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
    var ct = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];
    function ate999(n) {
      if (n === 100) return "cem"; var c = Math.floor(n / 100), r = n % 100, p = [];
      if (c) p.push(ct[c]); if (r) p.push(r < 20 ? u[r] : dz[Math.floor(r / 10)] + (r % 10 ? " e " + u[r % 10] : "")); return p.join(" e ");
    }
    function inteiro(n) {
      if (!n) return "zero"; var mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000, p = [];
      if (mi) p.push(ate999(mi) + (mi > 1 ? " milhões" : " milhão")); if (mil) p.push(mil === 1 ? "mil" : ate999(mil) + " mil");
      if (r) p.push(ate999(r)); var t = p.join(p.length > 1 && (r < 100 || r % 100 === 0) && r ? " e " : " "); return t;
    }
    var re = Math.floor(v + 1e-9), cen = Math.round((v - re) * 100), t = "";
    if (re) t = inteiro(re) + (re === 1 ? " real" : (re % 1e6 === 0 ? " de reais" : " reais"));
    if (cen) t += (re ? " e " : "") + ate999(cen) + (cen === 1 ? " centavo" : " centavos");
    return t || "zero real";
  }

  function marcaHtml(tam) {
    var a = D.ajustes;
    return "<span style='display:inline-block;width:" + tam + "px;height:" + tam + "px;border-radius:" + Math.round(tam / 4.5) + "px;overflow:hidden;vertical-align:middle'>" + (a.logo ? "<img src='" + a.logo + "' style='width:100%;height:100%;object-fit:contain'>" : LOGO) + "</span>";
  }
  function locador() { var a = D.ajustes; return { nome: a.locadorNome || a.dono || a.negocio, doc: a.locadorDoc, end: a.locadorEndereco }; }

  // ---------- recibos ----------
  function multaJuros(p) {
    var c = contrato(p.contratoId), n = dif(HOJE, data(p.venc)); if (n <= 0) return 0;
    return Math.round((p.valor * (c.multa || 0) / 100 + p.valor * 0.01 * n / 30) * 100) / 100;
  }
  function formRecebimento(pid) {
    var p = D.pagamentos.filter(function (x) { return x.id === pid; })[0], c = contrato(p.contratoId), mj = multaJuros(p);
    modal("<h1>Registrar recebimento</h1><p class='sub'>" + esc(c.inquilino) + " · aluguel de " + mesNome(p.ref) + " · venc. " + br(p.venc) + "</p>" +
      "<div class='duas'><div><label>Aluguel</label><input id='rAl' inputmode='decimal' value='" + p.valor.toFixed(2).replace(".", ",") + "'></div><div><label>Multa e juros" + (mj ? " (atraso)" : "") + "</label><input id='rMj' inputmode='decimal' value='" + mj.toFixed(2).replace(".", ",") + "'></div></div>" +
      "<div class='duas'><div><label>Outros (IPTU, água...)</label><input id='rOu' inputmode='decimal' value='0,00'></div><div><label>Desconto</label><input id='rDe' inputmode='decimal' value='0,00'></div></div>" +
      "<div class='duas'><div><label>Data do pagamento</label><input type='date' id='rDt' value='" + iso(HOJE) + "'></div><div><label>Forma</label><select id='rFo'><option>PIX</option><option>Dinheiro</option><option>Transferência</option><option>Boleto</option><option>Cartão</option></select></div></div>" +
      "<label>Observação no recibo (opcional)</label><input id='rOb' placeholder='Ex.: inclui a taxa de lixo'>" +
      "<div class='nota' style='margin-top:14px'>Total recebido: <b id='rTot'></b></div><div class='botoes'><button class='btn pri grande' id='okReceb'>Confirmar e emitir recibo</button></div>");
    function num(s) { return parseFloat(String(s || "0").replace(/\./g, "").replace(",", ".")) || 0; }
    function tot() { return num($("#rAl").value) + num($("#rMj").value) + num($("#rOu").value) - num($("#rDe").value); }
    function mostra() { $("#rTot").textContent = reais(tot()); }
    ["#rAl", "#rMj", "#rOu", "#rDe"].forEach(function (s) { $(s).oninput = mostra; }); mostra();
    $("#okReceb").onclick = function () {
      p.pagoEm = $("#rDt").value || iso(HOJE); p.valorPago = tot();
      p.recibo = { num: D.ajustes.proxRecibo++, emitidoEm: iso(HOJE), forma: $("#rFo").value, obs: $("#rOb").value,
        itens: [["Aluguel " + mesNome(p.ref), num($("#rAl").value)], ["Multa e juros por atraso", num($("#rMj").value)], ["Outros encargos", num($("#rOu").value)], ["Desconto", -num($("#rDe").value)]].filter(function (x) { return x[1]; }) };
      salvar(); desenhar(); recibo(p.id); toast("Recebimento registrado. ✔");
    };
  }
  function garanteRecibo(p) {
    if (!p.recibo) { p.recibo = { num: D.ajustes.proxRecibo++, emitidoEm: iso(HOJE), forma: "PIX", obs: "", itens: [["Aluguel " + mesNome(p.ref), p.valorPago || p.valor]] }; salvar(); }
    return p.recibo;
  }
  function htmlRecibo(p, inquilinoVendo) {
    var c = contrato(p.contratoId), im = imovel(c.imovelId), r = p.recibo, pe = pessoa(c.pessoaId) || {}, lo = locador(), v = p.valorPago || p.valor;
    return "<div class='recibo'><div class='rc-topo'>" + marcaHtml(52) + "<div class='rc-marca'><b>" + esc(D.ajustes.negocio) + "</b><small>" + esc(lo.nome) + (lo.doc ? " · " + esc(lo.doc) : "") + (lo.end ? "<br>" + esc(lo.end) : "") + "</small></div>" +
      "<div class='rc-num'><small>RECIBO Nº</small><b>" + p2(Math.floor(r.num / 100)) + p2(r.num % 100) + "</b></div></div>" +
      "<div class='rc-valor'><span>Valor</span><b>" + reais(v) + "</b></div>" +
      "<p>Recebi de <b>" + esc(c.inquilino) + "</b>" + (pe.cpf ? ", CPF " + esc(pe.cpf) : "") + ", a importância de <b>" + reais(v) + "</b> (" + extenso(v) + "), referente ao aluguel de <b>" + mesNome(p.ref) + "</b> (vencimento " + br(p.venc) + ") do imóvel <b>" + esc(im.nome) + "</b>" + (im.bairro ? ", bairro " + esc(im.bairro) : "") + ", dando plena quitação deste valor.</p>" +
      "<table class='tabela rc-tab'>" + r.itens.map(function (x) { return "<tr><td>" + esc(x[0]) + "</td><td>" + (x[1] < 0 ? "− " : "") + reais(Math.abs(x[1])) + "</td></tr>"; }).join("") + "<tr><td><b>Total</b></td><td><b>" + reais(v) + "</b></td></tr></table>" +
      "<p class='rc-mini'>Pago em " + br(p.pagoEm) + " por " + esc(r.forma) + "." + (r.obs ? " " + esc(r.obs) : "") + "</p>" +
      "<p class='rc-local'>" + esc(D.ajustes.cidade) + ", " + data(p.pagoEm).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) + ".</p>" +
      "<div class='rc-ass'>" + esc(lo.nome) + (lo.doc ? "<br><small>" + esc(lo.doc) + "</small>" : "") + "</div></div>";
  }
  function recibo(pid, inquilinoVendo) {
    var p = D.pagamentos.filter(function (x) { return x.id === pid; })[0], c = contrato(p.contratoId); garanteRecibo(p);
    var link = linkBase() + "?inquilino=" + idLink(c);
    var txt = "Olá, " + c.inquilino.split(" ")[0] + "! Recebemos o aluguel de " + mesNome(p.ref) + " (" + reais(p.valorPago || p.valor) + "). Obrigado!\nRecibo nº " + p.recibo.num + " disponível na sua área: " + link + "\n" + D.ajustes.dono;
    modal(htmlRecibo(p) + "<div class='botoes'><button class='btn pri' data-imprimir>Imprimir / salvar PDF</button>" + (inquilinoVendo ? "" : "<a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(c.telefone, txt) + "'>Enviar pelo WhatsApp</a>") + "</div>");
  }
  function telaRecibos() {
    var b = buscaTxt.toLowerCase();
    var ps = D.pagamentos.filter(function (p) { return p.pagoEm; }).filter(function (p) { var c = contrato(p.contratoId); return !b || (c.inquilino + " " + imovel(c.imovelId).nome).toLowerCase().indexOf(b) >= 0; })
      .sort(function (a, c) { return a.pagoEm < c.pagoEm ? 1 : -1; }).slice(0, 80);
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>Recibos</h1><p class='sub'>Todo aluguel recebido gera um recibo numerado, com a sua logo. Toque para ver, imprimir ou mandar.</p>" +
      "<input class='busca' id='busca' placeholder='Buscar inquilino ou imóvel' value='" + esc(buscaTxt) + "'>" +
      (ps.length ? "<div class='lista'>" + ps.map(function (p) { var c = contrato(p.contratoId); return "<div class='linha'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + (p.recibo ? "Nº " + p.recibo.num + " · " : "") + mesNome(p.ref) + " · pago " + br(p.pagoEm) + "</span></div><b>" + reais(p.valorPago || p.valor) + "</b><div class='acoes'><button class='btn' data-recibo='" + p.id + "'>" + (p.recibo ? "Ver recibo" : "Emitir recibo") + "</button></div></div>"; }).join("") + "</div>" : "<div class='vazio'>Nenhum recebimento ainda.</div>");
  }

  // ---------- inquilinos e ficha ----------
  function contratosDa(pid) { return D.contratos.filter(function (c) { return c.pessoaId === pid; }); }
  function telaInquilinos() {
    var b = buscaTxt.toLowerCase();
    var lista = D.pessoas.filter(function (p) { return !b || (p.nome + " " + p.cpf + " " + p.telefone).toLowerCase().indexOf(b) >= 0; }).sort(function (a, c) { return a.nome.localeCompare(c.nome); });
    return "<div class='linha-topo'><h1>Inquilinos (" + D.pessoas.length + ")</h1><button class='btn pri' data-novapessoa>+ Inquilino</button></div>" +
      "<input class='busca' id='busca' placeholder='Buscar por nome, CPF ou telefone' value='" + esc(buscaTxt) + "'>" +
      (lista.length ? "<div class='lista'>" + lista.map(function (p) {
        var c = contratosDa(p.id).filter(function (x) { return x.ativo; })[0];
        var atr = c && D.pagamentos.some(function (q) { return q.contratoId === c.id && !q.pagoEm && data(q.venc) < HOJE; });
        var selo = !c ? "<span class='selo futuro'>Sem contrato</span>" : atr ? "<span class='selo atraso'>Em atraso</span>" : "<span class='selo pago'>Em dia</span>";
        return "<a class='linha' href='#ficha/" + p.id + "'><div class='info com-foto'>" + avatar(p.nome) + "<div><b>" + esc(p.nome) + "</b><span>" + (c ? esc(imovel(c.imovelId).nome) + " · " + reais(c.valor) : (p.telefone ? esc(p.telefone) : "Ficha sem contrato")) + "</span></div></div>" + selo + "<span class='seta'>›</span></a>";
      }).join("") + "</div>" : "<div class='vazio'>Nenhum inquilino cadastrado.</div>");
  }
  function telaFicha(pid) {
    var p = pessoa(pid); if (!p) return "<div class='vazio'>Ficha não encontrada.</div>";
    var cs = contratosDa(pid), ativo = cs.filter(function (c) { return c.ativo; })[0];
    var pags = D.pagamentos.filter(function (q) { return cs.some(function (c) { return c.id === q.contratoId; }); });
    var pagos = pags.filter(function (q) { return q.pagoEm; }), emAtraso = pags.filter(function (q) { return !q.pagoEm && data(q.venc) < HOJE; });
    var atrasou = pagos.filter(function (q) { return q.pagoEm > q.venc; }).length;
    function lin(r, v) { return v ? "<tr><td>" + r + "</td><td>" + v + "</td></tr>" : ""; }
    var h = "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='linha-topo'><div><h1>" + esc(p.nome) + "</h1><p class='sub' style='margin:0'>Ficha do inquilino</p></div><button class='btn' data-editarpessoa='" + p.id + "'>Editar ficha</button></div>";
    h += "<div class='numeros'><div class='num v'><small>Pagamentos feitos</small><b>" + pagos.length + "</b></div><div class='num " + (atrasou ? "r" : "") + "'><small>Pagou com atraso</small><b>" + atrasou + "x</b></div><div class='num " + (emAtraso.length ? "r" : "v") + "'><small>Em aberto vencido</small><b>" + reais(emAtraso.reduce(function (s, q) { return s + q.valor; }, 0)) + "</b></div><div class='num'><small>Cliente desde</small><b>" + (cs.length ? br(cs.map(function (c) { return c.inicio; }).sort()[0]).slice(3) : "—") + "</b></div></div>";
    h += "<h2>Dados pessoais</h2><div class='cartao'><table class='tabela'>" + lin("CPF", esc(p.cpf) || "<span class='suave'>PENDENTE</span>") + lin("RG", esc(p.rg)) + lin("Nascimento", br(p.nascimento) !== "—" ? br(p.nascimento) : "") + lin("Estado civil", esc(p.estadoCivil)) + lin("Profissão", esc(p.profissao)) + lin("Renda mensal", p.renda ? reais(p.renda) : "") +
      lin("WhatsApp", esc(p.telefone)) + lin("E-mail", esc(p.email)) + lin("Endereço anterior", esc(p.enderecoAnterior)) + "</table>" + (p.obs ? "<div class='nota' style='margin:12px 0 0'>" + esc(p.obs) + "</div>" : "") +
      "<div class='botoes'>" + (p.telefone ? "<a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(p.telefone, "Olá, " + p.nome.split(" ")[0] + "!") + "'>Chamar no WhatsApp</a>" : "") + "</div></div>";
    var f = p.fiador || {};
    h += "<h2>Fiador</h2><div class='cartao'>" + (f.nome ? "<table class='tabela'>" + lin("Nome", esc(f.nome)) + lin("CPF", esc(f.cpf)) + lin("Telefone", esc(f.telefone)) + lin("Endereço", esc(f.endereco)) + "</table>" : "<p class='sub' style='margin:0'>Sem fiador cadastrado.</p>") + "</div>";
    h += "<h2>Documentos</h2><div class='cartao'>" + (p.docs.length ? "<div class='docs'>" + p.docs.map(function (d, i) { return "<div class='doc'>" + (d.tipo === "img" ? "<img src='" + d.data + "' alt=''>" : "<span class='pdf'>PDF</span>") + "<small>" + esc(d.nome) + "</small><div><a download='" + esc(d.nome) + "' href='" + d.data + "'>Baixar</a> · <button class='link' data-apagardoc='" + p.id + "|" + i + "'>Apagar</button></div></div>"; }).join("") + "</div>" : "<p class='sub' style='margin:0 0 6px'>RG, CPF, comprovante de renda e de endereço, contrato assinado em papel...</p>") +
      "<label class='btn' style='margin-top:10px'>+ Anexar documento (foto ou PDF)<input type='file' id='anexo' data-pessoa='" + p.id + "' accept='image/*,application/pdf' hidden></label></div>";
    h += "<h2>Contratos</h2>" + (cs.length ? "<div class='lista'>" + cs.map(function (c) { return "<a class='linha' href='#contrato/" + c.id + "'><div class='info'><b>" + esc(imovel(c.imovelId).nome) + "</b><span>" + br(c.inicio) + " a " + br(c.fim) + " · " + reais(c.valor) + "</span></div><span class='selo " + (c.ativo ? (c.assinatura === "assinado" ? "pago'>Vigente · assinado" : "vence'>Vigente · falta assinar") : "futuro'>Encerrado") + "</span><span class='seta'>›</span></a>"; }).join("") + "</div>" : "<div class='vazio'>Nenhum contrato.</div>");
    if (!ativo) h += "<div class='botoes'><button class='btn pri' data-alugarpara='" + p.id + "'>Alugar um imóvel para este inquilino</button></div>";
    h += "<h2>Últimos pagamentos</h2>" + (pags.length ? "<div class='lista'>" + pags.filter(function (q) { return dif(data(q.venc), HOJE) <= 40; }).sort(function (a, b) { return a.venc < b.venc ? 1 : -1; }).slice(0, 6).map(function (q) { return cartaoPagamento(q); }).join("") + "</div>" : "<p class='sub'>Sem pagamentos.</p>");
    return h;
  }
  function formPessoa(pid, depois) {
    var p = pid ? pessoa(pid) : novaPessoa(), f = p.fiador || {};
    function campo(idc, rot, v, extra) { return "<div><label>" + rot + "</label><input id='" + idc + "' value='" + esc(v || "") + "' " + (extra || "") + "></div>"; }
    modal("<h1>" + (pid ? "Editar ficha" : "Novo inquilino") + "</h1><label>Nome completo</label><input id='pNome' value='" + esc(p.nome) + "'>" +
      "<div class='duas'>" + campo("pCpf", "CPF", p.cpf, "inputmode='numeric'") + campo("pRg", "RG", p.rg) + "</div>" +
      "<div class='duas'>" + campo("pTel", "WhatsApp (com DDD)", p.telefone, "inputmode='tel'") + campo("pEmail", "E-mail", p.email, "type='email'") + "</div>" +
      "<div class='duas'>" + campo("pNasc", "Nascimento", p.nascimento, "type='date'") + campo("pCivil", "Estado civil", p.estadoCivil) + "</div>" +
      "<div class='duas'>" + campo("pProf", "Profissão", p.profissao) + campo("pRenda", "Renda mensal (R$)", p.renda, "inputmode='decimal'") + "</div>" +
      "<label>Endereço anterior</label><input id='pEnd' value='" + esc(p.enderecoAnterior) + "'><label>Observações (só você vê)</label><textarea id='pObs'>" + esc(p.obs) + "</textarea>" +
      "<h2>Fiador (se tiver)</h2><div class='duas'>" + campo("fNomeF", "Nome", f.nome) + campo("fCpfF", "CPF", f.cpf, "inputmode='numeric'") + "</div><div class='duas'>" + campo("fTelF", "Telefone", f.telefone, "inputmode='tel'") + campo("fEndF", "Endereço", f.endereco) + "</div>" +
      "<div class='botoes'><button class='btn pri grande' id='okPessoa'>Salvar ficha</button></div>" + (pid && !contratosDa(pid).length ? "<div class='botoes'><button class='btn perigo' id='apagaPessoa'>Apagar ficha</button></div>" : ""));
    $("#okPessoa").onclick = function () {
      if (!$("#pNome").value.trim()) return toast("Escreva o nome.");
      if (!pid) D.pessoas.push(p);
      p.nome = $("#pNome").value.trim(); p.cpf = $("#pCpf").value.trim(); p.rg = $("#pRg").value.trim(); p.telefone = $("#pTel").value.trim(); p.email = $("#pEmail").value.trim();
      p.nascimento = $("#pNasc").value; p.estadoCivil = $("#pCivil").value.trim(); p.profissao = $("#pProf").value.trim(); p.renda = parseFloat(String($("#pRenda").value).replace(/\./g, "").replace(",", ".")) || "";
      p.enderecoAnterior = $("#pEnd").value.trim(); p.obs = $("#pObs").value; p.fiador = { nome: $("#fNomeF").value.trim(), cpf: $("#fCpfF").value.trim(), telefone: $("#fTelF").value.trim(), endereco: $("#fEndF").value.trim() };
      contratosDa(p.id).forEach(function (c) { c.inquilino = p.nome; c.telefone = p.telefone; c.cpf = p.cpf; });
      salvar(); fecharModal(); if (depois) depois(p); else if (!pid) location.hash = "ficha/" + p.id; else desenhar(); toast("Ficha salva.");
    };
    if ($("#apagaPessoa")) $("#apagaPessoa").onclick = function () { if (confirm("Apagar esta ficha?")) { D.pessoas = D.pessoas.filter(function (x) { return x.id !== pid; }); salvar(); fecharModal(); location.hash = "inquilinos"; } };
  }

  // ---------- contrato completo ----------
  function meses(a, b) { var x = data(a), y = data(b); return (y.getFullYear() - x.getFullYear()) * 12 + y.getMonth() - x.getMonth() + (y.getDate() >= x.getDate() ? 0 : -1) + (y.getDate() + 1 >= x.getDate() ? 0 : 0); }
  // ---------- contrato timbrado (Lei 8.245/1991) ----------
  function textoContrato(c) {
    var im = imovel(c.imovelId), p = pessoa(c.pessoaId) || {}, lo = locador(), f = p.fiador || {}, a = D.ajustes;
    var n = c.prazoMeses || Math.max(1, Math.round(dif(data(c.fim), data(c.inicio)) / 30.4));
    var com = c.finalidade === "Comercial", k = 0;
    function cl(t, x) { k++; return "<h3>CLÁUSULA " + k + "ª · " + t + "</h3>" + x; }
    function par(x) { return "<p>" + x + "</p>"; }
    function v(x, larg) { return x ? esc(x) : "<span class='lacuna'>" + (larg || "________________") + "</span>"; }
    function qualif(x) { return (x.nacionalidade ? esc(x.nacionalidade) : "brasileiro(a)") + ", " + v(x.estadoCivil, "estado civil") + ", " + v(x.profissao ? x.profissao.toLowerCase() : "", "profissão") + ", portador(a) do RG nº " + v(x.rg, "________") + " e inscrito(a) no CPF sob o nº " + v(x.cpf) + (x.endereco || x.enderecoAnterior ? ", residente e domiciliado(a) em " + esc(x.endereco || x.enderecoAnterior) : ""); }
    var cidade = esc(a.cidade || "Coromandel-MG"), comarca = esc((a.cidade || "Coromandel-MG").replace(/-..$/, ""));
    var iptu = c.iptuPor === "Locador" ? "O IPTU e as taxas que incidam sobre o imóvel serão pagos pelo LOCADOR (art. 22, VIII)." : "Por disposição expressa deste contrato (art. 22, VIII, da Lei 8.245/91), o IPTU e as taxas que incidam sobre o imóvel durante a locação serão pagos pelo LOCATÁRIO, que entregará os comprovantes ao LOCADOR quando solicitado.";
    var garantia;
    if (c.garantia === "Fiador") garantia = par("Em garantia de todas as obrigações deste contrato, assina como FIADOR(A) e principal pagador(a), solidariamente responsável com o LOCATÁRIO, <b>" + v(f.nome) + "</b>, " + qualif(f) + ", que renuncia expressamente ao benefício de ordem (arts. 827 e 828, I, do Código Civil).") +
      par("A fiança vigora até a efetiva devolução das chaves, inclusive em caso de prorrogação da locação por prazo indeterminado (art. 39 da Lei 8.245/91)." + (/casad/i.test(f.estadoCivil || "") ? " O cônjuge do(a) fiador(a), <b>" + v(f.conjugeNome) + "</b>, CPF " + v(f.conjugeCpf) + ", assina este contrato dando a outorga exigida pelo art. 1.647, III, do Código Civil." : "")) +
      par("Ocorrendo qualquer das hipóteses do art. 40 da Lei 8.245/91 (morte, ausência, insolvência ou exoneração do fiador, entre outras), o LOCATÁRIO apresentará nova garantia em até 30 dias após ser notificado, sob pena de rescisão do contrato.");
    else if (c.garantia === "Caução") garantia = par("Em garantia, o LOCATÁRIO entrega ao LOCADOR caução em dinheiro de <b>" + reais(c.caucao) + "</b> (" + extenso(c.caucao) + "), que não excede três meses de aluguel e será depositada em caderneta de poupança, revertendo ao LOCATÁRIO os rendimentos (art. 38, § 2º, da Lei 8.245/91). Ao fim da locação, será devolvida com os rendimentos, descontados os débitos e reparos de responsabilidade do LOCATÁRIO.");
    else if (c.garantia === "Seguro fiança") garantia = par("Em garantia, o LOCATÁRIO contrata seguro de fiança locatícia" + (c.seguradora ? " com a seguradora <b>" + esc(c.seguradora) + "</b>" + (c.apolice ? ", apólice nº " + esc(c.apolice) : "") : "") + ", que abrangerá a totalidade das obrigações deste contrato (art. 41 da Lei 8.245/91), mantendo-o válido e renovando-o durante toda a locação.");
    else garantia = par("As partes ajustam a locação sem garantia. Nesse caso, o LOCADOR poderá exigir o pagamento do aluguel até o sexto dia útil do mês vencido (art. 42 da Lei 8.245/91), e a falta de pagamento autoriza o despejo com pedido de desocupação liminar (art. 59, § 1º, IX).");
    var prazo = com
      ? par("A locação vigorará por <b>" + n + " meses</b>, de <b>" + br(c.inicio) + "</b> a <b>" + br(c.fim) + "</b>. Findo o prazo, se o LOCATÁRIO continuar no imóvel por mais de 30 dias sem oposição do LOCADOR, a locação prorroga-se por prazo indeterminado, nas mesmas condições (art. 56, parágrafo único). A ação renovatória observará os requisitos do art. 51.")
      : par("A locação vigorará por <b>" + n + " meses</b>, de <b>" + br(c.inicio) + "</b> a <b>" + br(c.fim) + "</b>, devendo o LOCATÁRIO restituir o imóvel livre e desocupado ao fim do prazo.") +
        par(n >= 30 ? "Por ser o prazo igual ou superior a 30 meses, a locação termina no fim do prazo, independentemente de notificação; se o LOCATÁRIO permanecer no imóvel por mais de 30 dias sem oposição, presume-se prorrogada por prazo indeterminado, podendo o LOCADOR denunciá-la com 30 dias de aviso (art. 46, §§ 1º e 2º)."
          : "Por ser o prazo inferior a 30 meses, findo o prazo a locação prorroga-se automaticamente por prazo indeterminado, e a retomada do imóvel pelo LOCADOR somente poderá ocorrer nas hipóteses do art. 47 da Lei 8.245/91.");
    var testem = (c.testemunhas || []).concat([{}, {}]).slice(0, 2);
    var h = "<div class='contrato-doc timbrado'>" +
      "<div class='timbre-topo'>" + marcaHtml(50) + "<div class='rc-marca'><b>" + esc(a.negocio) + "</b><small>" + esc(lo.nome) + (lo.doc ? " · " + esc(lo.doc) : "") + "</small></div><div class='timbre-dir'>Contrato nº " + esc(c.numero || c.id.toUpperCase()) + "<br>" + cidade + "</div></div>" +
      "<h2 class='ct-tit'>CONTRATO DE LOCAÇÃO " + (com ? "NÃO RESIDENCIAL" : "RESIDENCIAL") + "</h2>" +
      "<div class='quadro'><table><tr><td>Imóvel</td><td>" + esc(im.nome) + (im.bairro ? ", bairro " + esc(im.bairro) : "") + ", " + cidade + (im.matricula ? " · inscrição/matrícula " + esc(im.matricula) : "") + "</td></tr><tr><td>Aluguel</td><td><b>" + reais(c.valor) + "</b> por mês · vencimento todo dia " + c.diaVenc + "</td></tr><tr><td>Prazo</td><td>" + n + " meses · " + br(c.inicio) + " a " + br(c.fim) + "</td></tr><tr><td>Garantia</td><td>" + esc(c.garantia) + "</td></tr><tr><td>Reajuste</td><td>anual · " + esc(c.indice) + "</td></tr></table></div>" +
      "<p><b>LOCADOR(A):</b> " + esc(lo.nome) + (lo.doc ? ", inscrito(a) no CPF/CNPJ sob o nº " + esc(lo.doc) : "") + (lo.end ? ", com endereço em " + esc(lo.end) : "") + ".</p>" +
      "<p><b>LOCATÁRIO(A):</b> <b>" + esc(c.inquilino) + "</b>, " + qualif(p) + (p.telefone ? ", telefone " + esc(p.telefone) : "") + (p.email ? ", e-mail " + esc(p.email) : "") + ".</p>" +
      "<p>As partes têm entre si justo e contratado o presente contrato de locação, que se regerá pela Lei nº 8.245/1991 (Lei do Inquilinato), pelo Código Civil e pelas cláusulas seguintes.</p>" +
      cl("DO OBJETO E DA DESTINAÇÃO", par("O LOCADOR dá em locação ao LOCATÁRIO o imóvel descrito no quadro acima" + (im.quartos ? ", com " + esc(im.quartos) + " quarto(s)" : "") + (im.area ? " e " + esc(im.area) + " m²" : "") + ", destinado exclusivamente a fins <b>" + (com ? "não residenciais (" + v(c.atividade, "atividade") + ")" : "residenciais") + "</b>.") + par("São vedadas a mudança de destinação, a sublocação, a cessão e o empréstimo do imóvel, total ou parcialmente, sem o consentimento prévio e escrito do LOCADOR (art. 13 da Lei 8.245/91).")) +
      cl("DO PRAZO", prazo) +
      cl("DO ALUGUEL E DO PAGAMENTO", par("O aluguel mensal é de <b>" + reais(c.valor) + "</b> (" + extenso(c.valor) + "), a ser pago até o dia <b>" + c.diaVenc + "</b> de cada mês, " + (c.formaPagamento ? esc(c.formaPagamento) : "por PIX") + (a.pix && a.pix.indexOf("exemplo") < 0 ? " (chave " + esc(a.pix) + ")" : "") + " ou outro meio indicado por escrito pelo LOCADOR.") + par("O LOCADOR fornecerá recibo discriminado de cada pagamento (art. 22, VI). O recebimento de valores fora do prazo é mera tolerância e não altera as condições deste contrato.")) +
      cl("DA MORA", par("O atraso no pagamento sujeitará o LOCATÁRIO a multa de <b>" + (c.multa || 0) + "%</b> sobre o valor em atraso, juros de mora de 1% ao mês, calculados dia a dia, e correção monetária pelo índice deste contrato. Havendo cobrança judicial, serão devidos também custas e honorários advocatícios.") + par("A falta de pagamento do aluguel e dos encargos autoriza a rescisão do contrato e a ação de despejo (art. 9º, III, e art. 62 da Lei 8.245/91).")) +
      cl("DO REAJUSTE", par("O aluguel será reajustado a cada 12 meses, a contar do início da locação, pela variação acumulada do <b>" + esc(c.indice) + "</b> ou, na sua extinção, pelo índice oficial que o substituir (Lei nº 10.192/2001). As partes podem, de comum acordo, fixar novo valor (art. 18 da Lei 8.245/91).")) +
      cl("DOS ENCARGOS", par(iptu) + par("Correm por conta do LOCATÁRIO as despesas de consumo de água, esgoto, energia elétrica, gás, telefone e internet" + (c.condominio ? ", bem como as despesas ordinárias de condomínio (art. 23, XII), cabendo ao LOCADOR as extraordinárias (art. 22, X)" : "") + ", devendo mantê-las em dia e apresentar os comprovantes ao fim da locação.")) +
      cl("DAS OBRIGAÇÕES DO LOCADOR", par("Cabe ao LOCADOR, nos termos do art. 22 da Lei 8.245/91: entregar o imóvel em estado de servir ao uso a que se destina; garantir o uso pacífico do imóvel; manter sua forma e destino; responder pelos vícios ou defeitos anteriores à locação; e fornecer recibo discriminado dos valores pagos.")) +
      cl("DAS OBRIGAÇÕES DO LOCATÁRIO", par("Cabe ao LOCATÁRIO, nos termos do art. 23 da Lei 8.245/91: pagar pontualmente o aluguel e os encargos; usar o imóvel conforme o contratado e tratá-lo com o mesmo cuidado como se fosse seu; restituí-lo no estado em que o recebeu, salvo as deteriorações do uso normal; levar imediatamente ao conhecimento do LOCADOR os danos e defeitos cuja reparação a este incumba; reparar os danos causados por si, seus dependentes ou visitantes; não modificar a forma interna ou externa do imóvel sem consentimento escrito; entregar ao LOCADOR os documentos de cobrança de tributos e encargos que receber; permitir a vistoria do imóvel mediante combinação prévia de dia e hora; e cumprir o regulamento do condomínio, se houver.")) +
      cl("DA VISTORIA E DAS BENFEITORIAS", par("O LOCATÁRIO declara receber o imóvel no estado descrito no <b>laudo de vistoria de entrada</b>, com fotos, que passa a integrar este contrato, e obriga-se a devolvê-lo no mesmo estado, ressalvado o desgaste natural, ocasião em que será feita a vistoria de saída.") +
        par("As benfeitorias necessárias, ainda que não autorizadas, serão indenizadas; as úteis, somente se autorizadas por escrito; as voluptuárias não serão indenizadas, podendo ser retiradas ao fim da locação, desde que sem dano ao imóvel (arts. 35 e 36 da Lei 8.245/91).")) +
      cl("DA GARANTIA", garantia + par("Fica vedada mais de uma modalidade de garantia neste contrato (art. 37, parágrafo único).")) +
      cl("DA DEVOLUÇÃO ANTECIPADA", par("Durante o prazo do contrato, o LOCADOR não poderá reaver o imóvel (art. 4º). O LOCATÁRIO poderá devolvê-lo antes do fim do prazo pagando multa equivalente a <b>três aluguéis</b>, reduzida proporcionalmente ao tempo de contrato já cumprido (art. 4º da Lei 8.245/91 e art. 413 do Código Civil).") + par("A multa não será devida se a devolução decorrer de transferência do LOCATÁRIO, pelo empregador, para prestar serviços em localidade diversa, desde que notifique o LOCADOR por escrito com pelo menos 30 dias de antecedência (art. 4º, parágrafo único).")) +
      cl("DO DIREITO DE PREFERÊNCIA", par("Em caso de venda, promessa de venda, cessão ou dação em pagamento do imóvel, o LOCATÁRIO terá preferência para adquiri-lo em igualdade de condições com terceiros, devendo o LOCADOR dar-lhe ciência inequívoca do negócio, e o LOCATÁRIO manifestar-se em 30 dias (arts. 27 e 28 da Lei 8.245/91).")) +
      cl("DA RESCISÃO E DA ENTREGA DAS CHAVES", par("O contrato poderá ser rescindido por mútuo acordo, por infração legal ou contratual, por falta de pagamento do aluguel e encargos ou para reparações urgentes determinadas pelo Poder Público (art. 9º da Lei 8.245/91).") + par("A devolução do imóvel somente se considerará feita com a entrega das chaves mediante recibo, após a vistoria de saída e a quitação dos aluguéis, encargos e eventuais reparos.")) +
      cl("DOS DADOS PESSOAIS", par("As partes autorizam o tratamento dos seus dados pessoais exclusivamente para a execução deste contrato, cobrança, emissão de recibos e cumprimento de obrigações legais, nos termos da Lei nº 13.709/2018 (LGPD), comprometendo-se o LOCADOR a guardá-los com segurança e a não compartilhá-los sem base legal.")) +
      (c.extras ? cl("DAS CONDIÇÕES ESPECIAIS", par(esc(c.extras).replace(/\n/g, "<br>"))) : "") +
      cl("DAS COMUNICAÇÕES E DA ASSINATURA ELETRÔNICA", par("As partes aceitam como válidas as notificações e comunicações feitas pelo WhatsApp e pelo e-mail informados neste contrato. Este contrato pode ser assinado eletronicamente, com registro de data, hora e dispositivo, valendo como prova de autoria e de concordância, nos termos do art. 10, § 2º, da MP nº 2.200-2/2001 e da Lei nº 14.063/2020.")) +
      cl("DO FORO", par("Fica eleito o foro da comarca de " + comarca + " para dirimir as questões oriundas deste contrato, com renúncia a qualquer outro, por mais privilegiado que seja.")) +
      "<p>E, por estarem justas e contratadas, as partes assinam o presente instrumento, em duas vias de igual teor, na presença de duas testemunhas.</p>" +
      "<p class='rc-local'>" + cidade + ", " + data(c.inicio).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) + ".</p>" +
      "<div class='ct-ass'><div>" + esc(lo.nome) + "<small>LOCADOR(A)" + (lo.doc ? " · " + esc(lo.doc) : "") + "</small></div>" +
      "<div>" + (c.assinatura === "assinado" && c.assinaturaImg ? "<img src='" + c.assinaturaImg + "' alt='assinatura'>" : "") + esc(c.inquilino) + "<small>LOCATÁRIO(A)" + (p.cpf ? " · CPF " + esc(p.cpf) : "") + (c.assinatura === "assinado" ? " · assinado eletronicamente em " + br(c.assinadoEm) : "") + "</small></div>" +
      (c.garantia === "Fiador" ? "<div>" + v(f.nome, "&nbsp;") + "<small>FIADOR(A)" + (f.cpf ? " · CPF " + esc(f.cpf) : "") + "</small></div>" + (/casad/i.test(f.estadoCivil || "") ? "<div>" + v(f.conjugeNome, "&nbsp;") + "<small>CÔNJUGE DO(A) FIADOR(A)</small></div>" : "") : "") +
      testem.map(function (t, i) { return "<div>" + (t.nome ? esc(t.nome) : "&nbsp;") + "<small>TESTEMUNHA " + (i + 1) + (t.cpf ? " · CPF " + esc(t.cpf) : " · CPF") + "</small></div>"; }).join("") + "</div>" +
      (c.assinaturaRegistro ? "<p class='rc-mini'>Registro da assinatura eletrônica do(a) locatário(a): " + esc(c.assinaturaRegistro) + "</p>" : "") +
      "<div class='timbre-pe'>" + esc(a.negocio) + " · " + esc(lo.nome) + (lo.doc ? " · " + esc(lo.doc) : "") + (lo.end ? " · " + esc(lo.end) : "") + "</div></div>";
    return h;
  }

  // ---------- novo contrato: os campos básicos numa tela só ----------
  function telaNovoContrato(iidPre) {
    var vagos = D.imoveis.filter(function (im) { return !contratoDo(im.id); });
    var pess = D.pessoas.filter(function (p) { return !contratosDa(p.id).some(function (x) { return x.ativo; }); });
    function cp(idc, rot, extra, val) { return "<div><label for='" + idc + "'>" + rot + "</label><input id='" + idc + "' " + (extra || "") + " value='" + esc(val || "") + "'></div>"; }
    function sel(idc, rot, ops, val) { return "<div><label for='" + idc + "'>" + rot + "</label><select id='" + idc + "'>" + ops.map(function (o) { var v = typeof o === "string" ? [o, o] : o; return "<option value='" + esc(v[0]) + "'" + (v[0] === val ? " selected" : "") + ">" + esc(v[1]) + "</option>"; }).join("") + "</select></div>"; }
    if (!vagos.length) return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>Novo contrato de aluguel</h1><div class='vazio'>Todos os imóveis estão alugados.<div class='botoes' style='justify-content:center'><button class='btn pri' data-novoimovel>+ Cadastrar imóvel</button></div></div>";
    var hoje = iso(HOJE);
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='boas'><div><small>Contrato de aluguel</small><h1>Novo contrato</h1><p>Preencha os campos básicos. O sistema gera o contrato timbrado, completo, pela Lei do Inquilinato.</p></div></div>" +
      "<div class='form-contrato'>" +
      "<div class='bloco'><div class='bloco-topo'><h3><span class='passo'>1</span> Imóvel</h3></div><div class='grade'>" + sel("nIm", "Imóvel que vai alugar", vagos.map(function (im) { return [im.id, im.nome]; }), iidPre) + sel("nFin", "Finalidade", ["Residencial", "Comercial"], "Residencial") + cp("nAtiv", "Atividade (se comercial)", "placeholder='Ex.: loja de roupas'") + "</div></div>" +
      "<div class='bloco'><div class='bloco-topo'><h3><span class='passo'>2</span> Locatário (inquilino)</h3></div><div class='grade'>" + sel("nPes", "Inquilino", [["", "+ Pessoa nova"]].concat(pess.map(function (p) { return [p.id, p.nome]; })), "") + cp("nNome", "Nome completo *") + cp("nCpf", "CPF *", "inputmode='numeric' placeholder='000.000.000-00'") + cp("nRg", "RG") +
        sel("nCivil", "Estado civil", ["solteiro(a)", "casado(a)", "união estável", "divorciado(a)", "viúvo(a)"], "solteiro(a)") + cp("nNac", "Nacionalidade", "", "brasileiro(a)") + cp("nProf", "Profissão") + cp("nRenda", "Renda mensal (R$)", "inputmode='decimal'") + cp("nTel", "WhatsApp *", "inputmode='tel'") + cp("nEmail", "E-mail", "type='email'") + "<div class='inteira'>" + cp("nEnd", "Endereço atual") + "</div></div></div>" +
      "<div class='bloco'><div class='bloco-topo'><h3><span class='passo'>3</span> Valores e prazo</h3></div><div class='grade'>" + cp("nValor", "Aluguel (R$) *", "inputmode='decimal'") + cp("nDia", "Vence todo dia *", "type='number' min='1' max='31'", "10") + cp("nIni", "Início *", "type='date'", hoje) + sel("nPrazo", "Prazo", [["12", "12 meses"], ["24", "24 meses"], ["30", "30 meses"], ["36", "36 meses"], ["60", "60 meses"]], "30") +
        sel("nInd", "Reajuste anual", ["IGP-M", "IPCA", "INPC"], "IPCA") + cp("nMulta", "Multa por atraso (%)", "inputmode='decimal'", "10") + sel("nIptu", "IPTU pago por", ["Locatário", "Locador"], "Locatário") + sel("nCond", "Tem condomínio?", [["", "Não"], ["1", "Sim"]], "") + cp("nForma", "Forma de pagamento", "", "por PIX") + "</div>" +
        "<p class='dica-campo'>Prazo de 30 meses ou mais deixa o dono retomar o imóvel no fim do contrato sem precisar de motivo (art. 46 da Lei 8.245/91).</p></div>" +
      "<div class='bloco'><div class='bloco-topo'><h3><span class='passo'>4</span> Garantia</h3></div><div class='grade'>" + sel("nGar", "Tipo de garantia (só uma, pela lei)", ["Fiador", "Caução", "Seguro fiança", "Sem garantia"], "Fiador") + "</div>" +
        "<div class='grade' id='gFiador'>" + cp("nFNome", "Nome do fiador") + cp("nFCpf", "CPF do fiador", "inputmode='numeric'") + cp("nFRg", "RG do fiador") + sel("nFCivil", "Estado civil do fiador", ["solteiro(a)", "casado(a)", "união estável", "divorciado(a)", "viúvo(a)"], "casado(a)") + cp("nFProf", "Profissão do fiador") + cp("nFTel", "Telefone do fiador", "inputmode='tel'") + "<div class='inteira'>" + cp("nFEnd", "Endereço do fiador") + "</div>" + cp("nFCNome", "Cônjuge do fiador (se casado)") + cp("nFCCpf", "CPF do cônjuge", "inputmode='numeric'") + "</div>" +
        "<div class='grade' id='gCaucao' hidden>" + cp("nCau", "Valor da caução (até 3 aluguéis)", "inputmode='decimal'") + "</div>" +
        "<div class='grade' id='gSeguro' hidden>" + cp("nSeg", "Seguradora") + cp("nApo", "Nº da apólice") + "</div></div>" +
      "<div class='bloco'><div class='bloco-topo'><h3><span class='passo'>5</span> Condições especiais e testemunhas</h3></div><label for='nExt'>Condições especiais (opcional)</label><textarea id='nExt' placeholder='Ex.: permitido um animal de pequeno porte; o imóvel é entregue com armários na cozinha'></textarea>" +
        "<div class='grade'>" + cp("nT1", "Testemunha 1") + cp("nT1c", "CPF testemunha 1", "inputmode='numeric'") + cp("nT2", "Testemunha 2") + cp("nT2c", "CPF testemunha 2", "inputmode='numeric'") + "</div></div>" +
      "<button class='btn ouro grande' id='gerarContrato'>Gerar contrato timbrado</button></div>";
  }
  function ligarNovoContrato() {
    var g = $("#nGar"); if (!g) return;
    function mostra() { $("#gFiador").hidden = g.value !== "Fiador"; $("#gCaucao").hidden = g.value !== "Caução"; $("#gSeguro").hidden = g.value !== "Seguro fiança"; }
    g.onchange = mostra; mostra();
    $("#nPes").onchange = function () {
      var p = pessoa(this.value) || novaPessoa(); var f = p.fiador || {};
      [["nNome", p.nome], ["nCpf", p.cpf], ["nRg", p.rg], ["nProf", p.profissao], ["nRenda", p.renda], ["nTel", p.telefone], ["nEmail", p.email], ["nEnd", p.enderecoAnterior], ["nFNome", f.nome], ["nFCpf", f.cpf], ["nFRg", f.rg], ["nFProf", f.profissao], ["nFTel", f.telefone], ["nFEnd", f.endereco], ["nFCNome", f.conjugeNome], ["nFCCpf", f.conjugeCpf]].forEach(function (x) { $("#" + x[0]).value = x[1] || ""; });
      if (p.estadoCivil) $("#nCivil").value = p.estadoCivil; if (f.estadoCivil) $("#nFCivil").value = f.estadoCivil;
    };
    $("#nIm").onchange = function () { var im = imovel(this.value); if (im && im.valorSugerido && !$("#nValor").value) $("#nValor").value = String(im.valorSugerido).replace(".", ","); $("#nFin").value = im && im.tipo === "Comercial" ? "Comercial" : "Residencial"; };
    $("#nIm").onchange();
    function num(s) { return parseFloat(String($(s).value).replace(/\./g, "").replace(",", ".")) || 0; }
    function val(s) { return $(s).value.trim(); }
    $("#gerarContrato").onclick = function () {
      var falta = [["nNome", "nome do inquilino"], ["nCpf", "CPF do inquilino"], ["nTel", "WhatsApp"], ["nValor", "valor do aluguel"]].filter(function (x) { return !val("#" + x[0]); });
      if (falta.length) { toast("Falta: " + falta.map(function (x) { return x[1]; }).join(", ") + "."); $("#" + falta[0][0]).focus(); return; }
      var cpf = soNum(val("#nCpf")); if (cpf.length !== 11 && cpf.length !== 14) return toast("Confira o CPF do inquilino.");
      var valor = num("#nValor");
      if (g.value === "Caução" && num("#nCau") > valor * 3) return toast("Pela lei, a caução é no máximo 3 aluguéis (" + reais(valor * 3) + ").");
      if (g.value === "Fiador" && !val("#nFNome")) return toast("Coloque o nome do fiador.");
      var p = pessoa($("#nPes").value); if (!p) { p = novaPessoa(); D.pessoas.push(p); }
      p.nome = val("#nNome"); p.cpf = val("#nCpf"); p.rg = val("#nRg"); p.estadoCivil = $("#nCivil").value; p.nacionalidade = val("#nNac"); p.profissao = val("#nProf"); p.renda = num("#nRenda") || ""; p.telefone = val("#nTel"); p.email = val("#nEmail"); p.enderecoAnterior = val("#nEnd");
      if (g.value === "Fiador") p.fiador = { nome: val("#nFNome"), cpf: val("#nFCpf"), rg: val("#nFRg"), estadoCivil: $("#nFCivil").value, profissao: val("#nFProf"), telefone: val("#nFTel"), endereco: val("#nFEnd"), conjugeNome: val("#nFCNome"), conjugeCpf: val("#nFCCpf"), nacionalidade: "brasileiro(a)" };
      var ini = data($("#nIni").value || iso(HOJE)), meses = +$("#nPrazo").value, fim = somaDias(new Date(ini.getFullYear(), ini.getMonth() + meses, ini.getDate()), -1);
      var seq = (D.ajustes.proxContrato = (D.ajustes.proxContrato || 0) + 1);
      var c = { id: id(), numero: HOJE.getFullYear() + "/" + p2(Math.floor(seq / 100)) + p2(seq % 100), imovelId: $("#nIm").value, pessoaId: p.id, inquilino: p.nome, telefone: p.telefone, cpf: p.cpf, valor: valor, diaVenc: Math.min(31, Math.max(1, +$("#nDia").value || 10)), inicio: iso(ini), fim: iso(fim), prazoMeses: meses,
        finalidade: $("#nFin").value, atividade: val("#nAtiv"), garantia: g.value, caucao: num("#nCau"), seguradora: val("#nSeg"), apolice: val("#nApo"), indice: $("#nInd").value, multa: num("#nMulta"), iptuPor: $("#nIptu").value, condominio: !!$("#nCond").value, formaPagamento: val("#nForma"),
        extras: $("#nExt").value, testemunhas: [{ nome: val("#nT1"), cpf: val("#nT1c") }, { nome: val("#nT2"), cpf: val("#nT2c") }], ativo: true, assinatura: "nao", assinadoEm: "" };
      D.contratos.push(c); gerarParcelas(); salvar(); location.hash = "contrato/" + c.id; toast("Contrato gerado. Confira, imprima ou mande para assinar.");
    };
  }

  // ---------- central de alertas (WhatsApp) ----------
  function alertasDoDia() {
    var hojeIso = iso(new Date());
    return D.pagamentos.filter(function (p) { var c = contrato(p.contratoId); return c && c.ativo && !p.pagoEm && dif(data(p.venc), HOJE) <= D.ajustes.diasAntes; })
      .map(function (p) { var n = dif(data(p.venc), HOJE), tipo = n < 0 ? "atraso" : n === 0 ? "dia" : "antes"; var env = D.avisos.some(function (a) { return a.pagamentoId === p.id && a.data === hojeIso; }); return { p: p, n: n, tipo: tipo, enviado: env }; })
      .filter(function (x) { return x.tipo !== "dia" || D.ajustes.avisoNoDia !== false; })
      .sort(function (a, b) { return a.n - b.n; });
  }
  function telaAlertas() {
    var al = alertasDoDia(), falta = al.filter(function (x) { return !x.enviado; });
    var rot = { antes: "Lembrete amigável", dia: "Vence hoje", atraso: "Cobrança" };
    return "<div class='boas'><div><small>WhatsApp dos inquilinos</small><h1>Alertas de hoje</h1><p>O sistema monta sozinho as mensagens do dia: lembrete antes de vencer, \"seu aluguel vence hoje\" e \"está vencido há X dias\".</p></div>" +
      (falta.length ? "<div class='boas-acoes'><button class='btn ouro' data-disparar>Disparar " + falta.length + " alerta" + (falta.length > 1 ? "s" : "") + "</button></div>" : "") + "</div>" +
      "<div class='kpis'>" + [["Para enviar hoje", falta.length, "r"], ["Já enviados hoje", al.length - falta.length, "v"], ["Vencem hoje", al.filter(function (x) { return x.tipo === "dia"; }).length, "o"], ["Em atraso", al.filter(function (x) { return x.tipo === "atraso"; }).length, "r"]].map(function (k) { return "<div class='kpi " + k[2] + "'><small>" + k[0] + "</small><b>" + k[1] + "</b></div>"; }).join("") + "</div>" +
      (al.length ? "<div class='lista'>" + al.map(function (x) {
        var c = contrato(x.p.contratoId);
        return "<div class='linha'><div class='info com-foto'>" + avatar(c.inquilino) + "<div><b>" + esc(c.inquilino) + "</b><span>" + rot[x.tipo] + " · " + (x.n < 0 ? "vencido há " + (-x.n) + " dia" + (x.n < -1 ? "s" : "") : x.n === 0 ? "vence hoje" : "vence em " + x.n + " dia" + (x.n > 1 ? "s" : "")) + " · " + reais(x.p.valor) + "</span></div></div>" +
          (x.enviado ? "<span class='selo pago'>Enviado hoje ✔</span>" : "<span class='selo " + (x.tipo === "atraso" ? "atraso" : "vence") + "'>A enviar</span>") + "<div class='acoes'><button class='btn zap' data-aviso='" + x.p.id + "'>" + (x.enviado ? "Reenviar" : "Enviar") + "</button></div></div>";
      }).join("") + "</div>" : "<div class='vazio'>Nenhum alerta para hoje. Todos em dia. ✔</div>") +
      "<div class='nota' style='margin-top:16px'><b>Como funciona:</b> todo dia o sistema separa quem precisa de aviso. Toque em <b>Disparar</b>: o WhatsApp abre com a mensagem pronta de cada inquilino, um atrás do outro; é só tocar em enviar. Os textos ficam em Ajustes › Avisos automáticos. Envio 100% sozinho, sem tocar, exige a API oficial do WhatsApp (cobrada pela Meta) e fica para a etapa da nuvem.</div>";
  }
  function dispararProximo() {
    var x = alertasDoDia().filter(function (a) { return !a.enviado; })[0];
    if (!x) { toast("Todos os alertas de hoje foram enviados. ✔"); desenhar(); return; }
    var c = contrato(x.p.contratoId), texto = preencher(D.ajustes.msgs[x.tipo], x.p), resta = alertasDoDia().filter(function (a) { return !a.enviado; }).length;
    modal("<h1>Alerta " + "para " + esc(c.inquilino.split(" ")[0]) + "</h1><p class='sub'>Faltam " + resta + " · " + esc(c.telefone) + "</p><div class='mensagem'>" + esc(texto) + "</div>" +
      "<div class='botoes'><a class='btn zap grande' id='zapProx' target='_blank' rel='noopener' href='" + linkZap(c.telefone, texto) + "'>Enviar no WhatsApp e ir para o próximo</a><button class='btn grande' id='pularProx'>Pular este</button></div>");
    $("#zapProx").onclick = function () { D.avisos.push({ id: id(), pagamentoId: x.p.id, tipo: x.tipo, data: iso(new Date()) }); salvar(); setTimeout(dispararProximo, 400); };
    $("#pularProx").onclick = function () { D.avisos.push({ id: id(), pagamentoId: x.p.id, tipo: "pulado", data: iso(new Date()) }); salvar(); dispararProximo(); };
  }

  // ---------- jurídico ----------
  function proxReajuste(c) { var i = data(c.inicio), r = new Date(i); while (r <= HOJE) r.setFullYear(r.getFullYear() + 1); return r; }
  function statusJur(c) {
    if (!c.ativo) return { cls: "futuro", txt: "Encerrado", k: "encerrados" };
    var n = dif(data(c.fim), HOJE);
    if (n < 0) return { cls: "atraso", txt: "Prazo vencido há " + (-n) + " dias", k: "vencer" };
    if (c.assinatura !== "assinado") return { cls: "vence", txt: "Assinatura pendente", k: "assinatura" };
    if (n <= 90) return { cls: "vence", txt: "Vence em " + n + " dias", k: "vencer" };
    return { cls: "pago", txt: "Vigente", k: "vigentes" };
  }
  var filtroJur = "todos";
  function telaJuridico() {
    var cs = D.contratos.slice().sort(function (a, b) { return a.fim < b.fim ? -1 : 1; });
    var vig = cs.filter(function (c) { return c.ativo; }), venc = vig.filter(function (c) { return dif(data(c.fim), HOJE) <= 90; }), ass = vig.filter(function (c) { return c.assinatura !== "assinado"; }), reaj = vig.filter(function (c) { return dif(proxReajuste(c), HOJE) <= 60; });
    var lista = cs.filter(function (c) { var s = statusJur(c); return filtroJur === "todos" ? c.ativo : filtroJur === "vencer" ? c.ativo && dif(data(c.fim), HOJE) <= 90 : filtroJur === "assinatura" ? c.ativo && c.assinatura !== "assinado" : filtroJur === "reajuste" ? c.ativo && dif(proxReajuste(c), HOJE) <= 60 : !c.ativo; });
    return "<div class='boas'><div><small>Gestão de contratos</small><h1>Jurídico</h1><p>Prazos, reajustes, assinaturas e os documentos de cada locação, timbrados e prontos.</p></div><div class='boas-acoes'><button class='btn ouro' data-novocontratogeral>+ Novo contrato de aluguel</button></div></div>" +
      "<div class='kpis'><div class='kpi destaque'><small>Contratos vigentes</small><b>" + vig.length + "</b><span>" + cs.filter(function (c) { return !c.ativo; }).length + " encerrados</span></div><div class='kpi " + (venc.length ? "r" : "v") + "'><small>Vencem em 90 dias</small><b>" + venc.length + "</b><span>renovar ou encerrar</span></div><div class='kpi " + (ass.length ? "r" : "v") + "'><small>Falta assinar</small><b>" + ass.length + "</b><span>mandar o link</span></div><div class='kpi o'><small>Reajustes em 60 dias</small><b>" + reaj.length + "</b><span>gerar o aditivo</span></div></div>" +
      "<div class='filtros'>" + [["todos", "Vigentes"], ["vencer", "A vencer"], ["assinatura", "Falta assinar"], ["reajuste", "Reajuste próximo"], ["encerrados", "Encerrados"]].map(function (x) { return "<button data-filtrojur='" + x[0] + "' class='" + (filtroJur === x[0] ? "on" : "") + "'>" + x[1] + "</button>"; }).join("") + "</div>" +
      (lista.length ? "<div class='lista'>" + lista.map(function (c) { var s = statusJur(c); return "<a class='linha' href='#contrato/" + c.id + "'><div class='info com-foto'>" + avatar(c.inquilino) + "<div><b>" + esc(c.inquilino) + "</b><span>" + esc(imovel(c.imovelId).nome) + " · nº " + esc(c.numero || c.id.toUpperCase()) + " · até " + br(c.fim) + (c.ativo ? " · reajuste " + br(iso(proxReajuste(c))) + " (" + esc(c.indice) + ")" : "") + "</span></div></div><span class='selo " + s.cls + "'>" + s.txt + "</span><span class='seta'>›</span></a>"; }).join("") + "</div>" : "<div class='vazio'>Nenhum contrato aqui.</div>");
  }
  function cabecalhoDoc(titulo, c) {
    var a = D.ajustes, lo = locador();
    return "<div class='contrato-doc timbrado'><div class='timbre-topo'>" + marcaHtml(50) + "<div class='rc-marca'><b>" + esc(a.negocio) + "</b><small>" + esc(lo.nome) + (lo.doc ? " · " + esc(lo.doc) : "") + "</small></div><div class='timbre-dir'>Contrato nº " + esc(c.numero || c.id.toUpperCase()) + "<br>" + esc(a.cidade) + "</div></div><h2 class='ct-tit'>" + titulo + "</h2>";
  }
  function rodapeDoc(assin) {
    var a = D.ajustes, lo = locador();
    return "<p class='rc-local'>" + esc(a.cidade) + ", " + HOJE.toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" }) + ".</p><div class='ct-ass'>" + assin.map(function (x) { return "<div>" + x[0] + "<small>" + x[1] + "</small></div>"; }).join("") + "</div><div class='timbre-pe'>" + esc(a.negocio) + " · " + esc(lo.nome) + (lo.doc ? " · " + esc(lo.doc) : "") + (lo.end ? " · " + esc(lo.end) : "") + "</div></div>";
  }
  function docJuridico(tipo, cid) {
    var c = contrato(cid), im = imovel(c.imovelId), p = pessoa(c.pessoaId) || {}, f = p.fiador || {}, lo = locador(), h = "";
    var partes = "<p><b>LOCADOR(A):</b> " + esc(lo.nome) + (lo.doc ? ", CPF/CNPJ " + esc(lo.doc) : "") + ".<br><b>LOCATÁRIO(A):</b> " + esc(c.inquilino) + (p.cpf ? ", CPF " + esc(p.cpf) : "") + ".<br><b>IMÓVEL:</b> " + esc(im.nome) + (im.bairro ? ", " + esc(im.bairro) : "") + ", " + esc(D.ajustes.cidade) + ".<br><b>CONTRATO:</b> nº " + esc(c.numero || c.id.toUpperCase()) + ", de " + br(c.inicio) + ".</p>";
    var assBase = [[esc(lo.nome), "LOCADOR(A)"], [esc(c.inquilino), "LOCATÁRIO(A)"]];
    if (tipo === "notificacao") {
      var ab = D.pagamentos.filter(function (q) { return q.contratoId === c.id && !q.pagoEm && data(q.venc) < HOJE; }).sort(function (a, b) { return a.venc < b.venc ? -1 : 1; });
      var tot = 0, linhas = ab.map(function (q) { var mj = multaJuros(q); tot += q.valor + mj; return "<tr><td>Aluguel " + mesNome(q.ref) + " · venc. " + br(q.venc) + "</td><td>" + reais(q.valor) + "</td><td>" + reais(mj) + "</td><td>" + reais(q.valor + mj) + "</td></tr>"; }).join("");
      h = cabecalhoDoc("NOTIFICAÇÃO EXTRAJUDICIAL", c) + "<p><b>NOTIFICANTE:</b> " + esc(lo.nome) + (lo.doc ? ", CPF/CNPJ " + esc(lo.doc) : "") + ".<br><b>NOTIFICADO(A):</b> " + esc(c.inquilino) + (p.cpf ? ", CPF " + esc(p.cpf) : "") + (c.garantia === "Fiador" && f.nome ? "<br><b>FIADOR(A) CIENTIFICADO(A):</b> " + esc(f.nome) + (f.cpf ? ", CPF " + esc(f.cpf) : "") : "") + ".</p>" +
        "<p>Pela presente, fica V. Sa. <b>NOTIFICADO(A)</b> de que, em razão do contrato de locação nº " + esc(c.numero || c.id.toUpperCase()) + ", referente ao imóvel situado em " + esc(im.nome) + ", encontram-se em aberto os seguintes valores:</p>" +
        (ab.length ? "<table class='tabela doc-tab'><tr><td><b>Débito</b></td><td><b>Valor</b></td><td><b>Multa e juros</b></td><td><b>Total</b></td></tr>" + linhas + "<tr><td colspan='3'><b>Total atualizado até " + br(iso(HOJE)) + "</b></td><td><b>" + reais(tot) + "</b></td></tr></table>" : "<p><i>Nenhum valor vencido em aberto nesta data.</i></p>") +
        "<p>Fica concedido o prazo de <b>5 (cinco) dias</b>, contados do recebimento desta, para o pagamento do débito acima, " + (D.ajustes.pix && D.ajustes.pix.indexOf("exemplo") < 0 ? "pela chave PIX " + esc(D.ajustes.pix) + ", " : "") + "ou para o contato com o NOTIFICANTE a fim de regularizar a situação.</p>" +
        "<p>O não pagamento no prazo caracteriza infração contratual e legal, autorizando a rescisão do contrato e o ajuizamento de ação de despejo por falta de pagamento cumulada com cobrança dos aluguéis e encargos (arts. 9º, III, e 62 da Lei nº 8.245/1991), com acréscimo de custas e honorários advocatícios" + (c.garantia === "Fiador" ? ", respondendo o(a) fiador(a) solidariamente" : "") + ".</p><p>Caso o pagamento já tenha sido efetuado, favor desconsiderar esta notificação e enviar o comprovante.</p>" +
        rodapeDoc([[esc(lo.nome), "NOTIFICANTE"], ["&nbsp;", "RECEBIDO POR · DATA"]]);
    } else if (tipo === "aditivo") {
      var pct = c._pct || 0, novo = Math.round(c.valor * (1 + pct / 100) * 100) / 100, desde = iso(proxReajuste(c));
      h = cabecalhoDoc("TERMO ADITIVO DE REAJUSTE DE ALUGUEL", c) + partes +
        "<p>As partes acima, de comum acordo e conforme a cláusula de reajuste do contrato de locação, resolvem aditá-lo nos seguintes termos:</p>" +
        "<h3>CLÁUSULA 1ª · DO REAJUSTE</h3><p>Aplicada a variação acumulada do <b>" + esc(c.indice) + "</b> nos últimos 12 meses, de <b>" + String(pct).replace(".", ",") + "%</b>, o aluguel mensal passa de " + reais(c.valor) + " para <b>" + reais(novo) + "</b> (" + extenso(novo) + "), a partir do vencimento de " + br(desde) + ".</p>" +
        "<h3>CLÁUSULA 2ª · DA RATIFICAÇÃO</h3><p>Permanecem inalteradas e em pleno vigor as demais cláusulas do contrato, inclusive a garantia, que se estende a este aditivo.</p>" +
        rodapeDoc(assBase.concat(c.garantia === "Fiador" && f.nome ? [[esc(f.nome), "FIADOR(A)"]] : []));
    } else if (tipo === "chaves") {
      h = cabecalhoDoc("TERMO DE ENTREGA DE CHAVES E VISTORIA DE SAÍDA", c) + partes +
        "<p>O LOCADOR declara ter recebido nesta data as chaves do imóvel acima, devolvido pelo LOCATÁRIO, ficando encerrada a posse direta.</p>" +
        "<p>Realizada a vistoria de saída e comparada com o laudo de entrada, constatou-se: <span class='lacuna'>______________________________________________</span>.</p>" +
        "<p>Ficam ressalvados ao LOCADOR os valores de aluguéis, encargos e reparos eventualmente pendentes até esta data, que poderão ser cobrados do LOCATÁRIO" + (c.garantia === "Fiador" ? " e do fiador" : "") + (c.garantia === "Caução" ? ", podendo ser descontados da caução" : "") + ". Não havendo pendências, as partes dão-se plena quitação quanto à locação.</p>" +
        rodapeDoc(assBase);
    } else if (tipo === "distrato") {
      h = cabecalhoDoc("DISTRATO DE CONTRATO DE LOCAÇÃO", c) + partes +
        "<h3>CLÁUSULA 1ª · DO OBJETO</h3><p>As partes resolvem, de comum acordo, rescindir o contrato de locação acima identificado, a partir de <span class='lacuna'>____/____/______</span>, data em que o LOCATÁRIO entregará o imóvel livre, desocupado e com as chaves, após vistoria de saída.</p>" +
        "<h3>CLÁUSULA 2ª · DA MULTA</h3><p>Por se tratar de rescisão de comum acordo, as partes dispensam a multa compensatória prevista no contrato.</p>" +
        "<h3>CLÁUSULA 3ª · DA QUITAÇÃO</h3><p>Pagos os aluguéis e encargos até a data da entrega das chaves e feitos os reparos apontados na vistoria de saída, as partes dar-se-ão plena, geral e irrevogável quitação, nada mais tendo a reclamar uma da outra quanto à locação" + (c.garantia === "Fiador" ? ", ficando o(a) fiador(a) exonerado(a)" : "") + ".</p>" +
        rodapeDoc(assBase.concat(c.garantia === "Fiador" && f.nome ? [[esc(f.nome), "FIADOR(A)"]] : [], [["&nbsp;", "TESTEMUNHA 1 · CPF"], ["&nbsp;", "TESTEMUNHA 2 · CPF"]]));
    }
    modal("<div class='folha-modal'>" + h + "</div><div class='botoes'><button class='btn pri' data-imprimir>Imprimir / salvar PDF</button>" + (tipo === "aditivo" ? "<button class='btn ouro' id='aplicaReaj'>Aplicar o novo valor no sistema</button>" : "") + (tipo === "notificacao" && c.telefone ? "<a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(c.telefone, "Olá, " + c.inquilino.split(" ")[0] + ". Segue notificação referente aos aluguéis em aberto do " + im.nome + ". Por favor, entre em contato para regularizar. " + D.ajustes.dono) + "'>Avisar pelo WhatsApp</a>" : "") + "</div>");
    if (tipo === "aditivo") $("#aplicaReaj").onclick = function () {
      var pct2 = parseFloat(String(c._pct || 0)) || 0; if (!pct2) return toast("Informe o percentual.");
      var nv = Math.round(c.valor * (1 + pct2 / 100) * 100) / 100, desde2 = iso(proxReajuste(c)); c.valor = nv;
      D.pagamentos.forEach(function (q) { if (q.contratoId === c.id && !q.pagoEm && q.venc >= desde2) q.valor = nv; }); salvar(); fecharModal(); desenhar(); toast("Aluguel reajustado para " + reais(nv) + ".");
    };
  }
  function pedirReajuste(cid) {
    var c = contrato(cid);
    modal("<h1>Aditivo de reajuste</h1><p class='sub'>Próximo reajuste em " + br(iso(proxReajuste(c))) + " pelo " + esc(c.indice) + ". Consulte o acumulado de 12 meses do índice (site do IBGE ou da FGV) e coloque aqui.</p><label>Percentual acumulado (%)</label><input id='jPct' inputmode='decimal' placeholder='Ex.: 4,68'><div class='botoes'><button class='btn pri grande' id='okPct'>Gerar aditivo timbrado</button></div>");
    $("#okPct").onclick = function () { var v = parseFloat($("#jPct").value.replace(",", ".")); if (!v && v !== 0) return toast("Coloque o percentual."); c._pct = v; docJuridico("aditivo", cid); };
  }

  // ---------- financeiro ----------
  var mesFin = iso(HOJE).slice(0, 7);
  function movimentosDoMes(ref) {
    var receb = D.pagamentos.filter(function (p) { return p.pagoEm && p.pagoEm.slice(0, 7) === ref; }).map(function (p) { var c = contrato(p.contratoId); return { data: p.pagoEm, descricao: "Aluguel " + mesNome(p.ref) + " · " + c.inquilino, valor: p.valorPago || p.valor, tipo: "entrada", categoria: "Aluguéis", imovelId: c.imovelId, auto: true }; });
    return receb.concat(D.caixa.filter(function (x) { return x.data.slice(0, 7) === ref; })).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
  }
  function telaFinanceiro() {
    var y = +mesFin.slice(0, 4), m = +mesFin.slice(5) - 1, todos = movimentosDoMes(mesFin);
    var ent = todos.filter(function (x) { return x.tipo === "entrada"; }).reduce(function (s, x) { return s + x.valor; }, 0);
    var sai = todos.filter(function (x) { return x.tipo === "saida"; }).reduce(function (s, x) { return s + x.valor; }, 0);
    var aRec = D.pagamentos.filter(function (p) { var c = contrato(p.contratoId); return c && c.ativo && !p.pagoEm && p.ref <= mesFin; }).reduce(function (s, p) { return s + p.valor; }, 0);
    var ant = iso(new Date(y, m - 1, 1)).slice(0, 7), prox = iso(new Date(y, m + 1, 1)).slice(0, 7);
    var cats = {}; todos.filter(function (x) { return x.tipo === "saida"; }).forEach(function (x) { cats[x.categoria] = (cats[x.categoria] || 0) + x.valor; });
    var maxC = Math.max.apply(null, [1].concat(Object.keys(cats).map(function (k) { return cats[k]; })));
    var porIm = {}; todos.forEach(function (x) { if (!x.imovelId) return; var o = porIm[x.imovelId] = porIm[x.imovelId] || { e: 0, s: 0 }; if (x.tipo === "entrada") o.e += x.valor; else o.s += x.valor; });
    // gráfico do ano
    var anos = [], maxA = 1; for (var i = 0; i < 12; i++) { var r = y + "-" + p2(i + 1), mv = movimentosDoMes(r), e = mv.filter(function (x) { return x.tipo === "entrada"; }).reduce(function (s, x) { return s + x.valor; }, 0), s2 = mv.filter(function (x) { return x.tipo === "saida"; }).reduce(function (s, x) { return s + x.valor; }, 0); anos.push([r, e, s2]); maxA = Math.max(maxA, e, s2); }
    var totAno = anos.reduce(function (s, a) { return s + a[1] - a[2]; }, 0);
    var graf = "<svg class='graf-ano' viewBox='0 0 360 140' preserveAspectRatio='none'>" + anos.map(function (a, i) { var x = 8 + i * 29.5, he = a[1] / maxA * 112, hs = a[2] / maxA * 112; return "<rect x='" + x + "' y='" + (120 - he) + "' width='11' height='" + he + "' rx='3' fill='#0f2a4a'" + (a[0] === mesFin ? "" : " opacity='.55'") + "/><rect x='" + (x + 12) + "' y='" + (120 - hs) + "' width='11' height='" + hs + "' rx='3' fill='#c9a45c'" + (a[0] === mesFin ? "" : " opacity='.6'") + "/><text x='" + (x + 11.5) + "' y='134' text-anchor='middle' font-size='8.5' fill='#5f6b7a' style='stroke:none'>" + ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][i] + "</text>"; }).join("") + "</svg>";
    return "<div class='boas'><div><small>Financeiro</small><h1>" + mesNome(mesFin).replace(/^./, function (l) { return l.toUpperCase(); }) + "</h1><p>Tudo o que entra e sai. Os aluguéis recebidos entram sozinhos.</p></div><div class='boas-acoes'><button class='btn' data-mes='" + ant + "'>‹ Mês anterior</button><button class='btn' data-mes='" + prox + "'>Próximo ›</button></div></div>" +
      "<div class='lancar-rapido'><button class='btn entrada' data-lancartipo='entrada'><b>+</b> Lançar receita</button><button class='btn saida' data-lancartipo='saida'><b>−</b> Lançar despesa</button><a class='btn' href='#recibos'>Recibos</a><button class='btn' data-planilha>Planilha (Excel)</button></div>" +
      "<div class='kpis'><div class='kpi v'><small>Entradas</small><b>" + reais(ent) + "</b><span>" + todos.filter(function (x) { return x.tipo === "entrada"; }).length + " lançamentos</span></div><div class='kpi r'><small>Saídas</small><b>" + reais(sai) + "</b><span>" + todos.filter(function (x) { return x.tipo === "saida"; }).length + " lançamentos</span></div><div class='kpi destaque'><small>Resultado do mês</small><b>" + reais(ent - sai) + "</b><span>no ano: " + reais(totAno) + "</span></div><div class='kpi o'><small>A receber (em aberto)</small><b>" + reais(aRec) + "</b><span>aluguéis até " + mesNome(mesFin) + "</span></div></div>" +
      "<div class='painel'><section>" +
      "<div class='bloco'><div class='bloco-topo'><h3>Movimentos do mês</h3></div>" + (todos.length ? "<div class='lista'>" + todos.map(function (x) { return "<div class='linha'><div class='info com-foto'><span class='mov-ic " + (x.tipo === "saida" ? "s" : "e") + "'>" + (x.tipo === "saida" ? "−" : "+") + "</span><div><b>" + esc(x.descricao) + "</b><span>" + br(x.data) + " · " + esc(x.categoria || "") + (x.imovelId && imovel(x.imovelId) && !x.auto ? " · " + esc(imovel(x.imovelId).nome) : "") + "</span></div></div><b class='" + (x.tipo === "saida" ? "menos" : "mais") + "'>" + (x.tipo === "saida" ? "− " : "+ ") + reais(x.valor) + "</b>" + (x.id ? "<div class='acoes'><button class='btn leve' data-apagarcaixa='" + x.id + "' title='Apagar'>Apagar</button></div>" : "") + "</div>"; }).join("") + "</div>" : "<div class='vazio'>Nenhum movimento neste mês.</div>") + "</div>" +
      "</section><aside>" +
      "<div class='bloco'><div class='bloco-topo'><h3>Ano de " + y + "</h3></div>" + graf + "<div class='legenda'><span><i style='background:#0f2a4a'></i>Entradas</span><span><i style='background:#c9a45c'></i>Saídas</span></div></div>" +
      "<div class='bloco'><div class='bloco-topo'><h3>Despesas por tipo</h3></div>" + (Object.keys(cats).length ? Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; }).map(function (k) { return "<div class='barra-cat'><div><span>" + esc(k) + "</span><b>" + reais(cats[k]) + "</b></div><i><u style='width:" + Math.round(cats[k] / maxC * 100) + "%'></u></i></div>"; }).join("") : "<p class='sub' style='margin:0'>Nenhuma despesa no mês.</p>") + "</div>" +
      "<div class='bloco'><div class='bloco-topo'><h3>Resultado por imóvel</h3></div>" + (Object.keys(porIm).length ? "<table class='tabela'>" + Object.keys(porIm).map(function (k) { var o = porIm[k]; return "<tr><td>" + esc(imovel(k) ? imovel(k).nome : "") + "</td><td class='" + (o.e - o.s < 0 ? "menos" : "mais") + "'>" + reais(o.e - o.s) + "</td></tr>"; }).join("") + "</table>" : "<p class='sub' style='margin:0'>Sem movimentos por imóvel.</p>") + "</div>" +
      "</aside></div>";
  }

  // ---------- criar senha no primeiro acesso ----------
  function telaCriarSenha() {
    $("#abas").hidden = true; $("#btnAjustes").hidden = true; document.body.classList.add("portal");
    $("#tela").innerHTML = "<div class='trava'>" + marcaHtml(110) + "<h1>" + esc(D.ajustes.negocio) + "</h1><p class='sub'>Este é o seu painel particular. Crie uma senha para que só você tenha acesso.</p><input id='pin1' type='password' inputmode='numeric' placeholder='Nova senha' autocomplete='new-password'><input id='pin2' type='password' inputmode='numeric' placeholder='Repita a senha' autocomplete='new-password'><button class='btn ouro grande' id='pinCria'>Criar senha e entrar</button><button class='link' id='pinPula' style='margin-top:14px'>Agora não</button></div>";
    function sai() { $("#abas").hidden = false; $("#btnAjustes").hidden = false; document.body.classList.remove("portal"); desenhar(); }
    $("#pinCria").onclick = function () { var a = $("#pin1").value; if (a.length < 4) return toast("Use pelo menos 4 dígitos."); if (a !== $("#pin2").value) return toast("As senhas não são iguais."); D.ajustes.pin = a; salvar(); sessionStorage.setItem("lg_ok", "1"); toast("Senha criada. ✔"); sai(); };
    $("#pinPula").onclick = function () { sessionStorage.setItem("lg_pulou", "1"); sai(); };
  }

  function telaContrato(cid) {
    var c = contrato(cid); if (!c) return "<div class='vazio'>Contrato não encontrado.</div>";
    var ass = c.assinatura === "assinado" ? "<span class='selo pago'>Assinado em " + br(c.assinadoEm) + "</span>" : "<span class='selo vence'>Falta assinar</span>";
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='linha-topo'><div><h1>Contrato</h1><p class='sub' style='margin:0'>" + esc(c.inquilino) + " · " + esc(imovel(c.imovelId).nome) + "</p></div>" + ass + "</div>" +
      "<div class='botoes' style='margin-bottom:12px'><button class='btn pri' data-imprimir>Imprimir / salvar PDF</button>" + (c.assinatura !== "assinado" ? "<button class='btn zap' data-assinatura='" + c.id + "'>Mandar para assinar</button>" : "") + "<button class='btn' data-editarcontrato='" + c.id + "'>Editar dados</button><a class='btn' href='#ficha/" + c.pessoaId + "'>Ficha do inquilino</a></div>" +
      "<div class='bloco docs-jur'><div class='bloco-topo'><h3>Documentos jurídicos</h3><a href='#juridico'>Jurídico ›</a></div><div class='botoes' style='margin:0'><button class='btn' data-docjur='notificacao|" + c.id + "'>Notificação de atraso</button><button class='btn' data-reajuste='" + c.id + "'>Aditivo de reajuste</button><button class='btn' data-docjur='chaves|" + c.id + "'>Termo de entrega de chaves</button><button class='btn' data-docjur='distrato|" + c.id + "'>Distrato</button>" + (c.ativo ? "<button class='btn' data-renovar='" + c.id + "'>Renovar</button><button class='btn perigo' data-encerrar='" + c.id + "'>Encerrar</button>" : "") + "</div></div>" +
      "<div class='nota'>Contrato montado pela Lei do Inquilinato (Lei 8.245/91) com os dados preenchidos. Recomendação: o advogado de confiança valida o modelo uma vez; depois o sistema gera sozinho em toda locação.</div>" +
      "<div class='cartao folha'>" + textoContrato(c) + "</div>";
  }

  // ---------- senha de acesso ----------
  function telaTrava() {
    $("#abas").hidden = true; $("#btnAjustes").hidden = true; document.body.classList.add("portal");
    $("#tela").innerHTML = "<div class='trava'>" + marcaHtml(72) + "<h1>" + esc(D.ajustes.negocio) + "</h1><p class='sub'>Painel particular. Digite sua senha.</p><input id='pinIn' type='password' inputmode='numeric' autocomplete='current-password' placeholder='Senha'><button class='btn pri grande' id='pinOk'>Entrar</button></div>";
    function tenta() { if ($("#pinIn").value === D.ajustes.pin) { sessionStorage.setItem("lg_ok", "1"); $("#abas").hidden = false; $("#btnAjustes").hidden = false; document.body.classList.remove("portal"); desenhar(); } else { toast("Senha errada."); $("#pinIn").value = ""; } }
    $("#pinOk").onclick = tenta; $("#pinIn").onkeydown = function (e) { if (e.key === "Enter") tenta(); }; $("#pinIn").focus();
  }

  // ---------- solicitações (conversa inquilino ↔ dono) ----------
  var TIPOS_SOL = ["Conserto / manutenção", "Dúvida", "Segunda via / pagamento", "Renovação ou saída", "Outro assunto"];
  function migrarSolicitacoes(d) {
    if (!d.solicitacoes) {
      d.solicitacoes = (d.chamados || []).map(function (x) { return { id: x.id, contratoId: x.contratoId, tipo: "Conserto / manutenção", status: x.status === "aberto" ? "aberta" : "resolvida", lidaDono: false, lidaInq: true, mensagens: [{ de: "inq", texto: x.texto, data: x.data + "T09:12", foto: "" }] }; });
    }
    return d;
  }
  function abertasSol() { return D.solicitacoes.filter(function (s) { return s.status !== "resolvida"; }); }
  function naoLidasDono() { return D.solicitacoes.filter(function (s) { return !s.lidaDono; }).length; }
  function quando(t) { var d = new Date(t); return isNaN(d) ? br(String(t).slice(0, 10)) : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); }
  function seloSol(s) { return { aberta: "<span class='selo vence'>Aberta</span>", andamento: "<span class='selo azul'>Em andamento</span>", resolvida: "<span class='selo pago'>Resolvida</span>" }[s.status]; }
  function telaSolicitacoes() {
    var ls = D.solicitacoes.slice().sort(function (a, b) { var x = a.mensagens[a.mensagens.length - 1].data, y = b.mensagens[b.mensagens.length - 1].data; return (a.status === "resolvida") - (b.status === "resolvida") || (x < y ? 1 : -1); });
    return "<h1>Solicitações</h1><p class='sub'>Pedidos e mensagens que os inquilinos mandam pelo app. Responda aqui mesmo.</p>" +
      (ls.length ? "<div class='lista'>" + ls.map(function (s) { var c = contrato(s.contratoId), u = s.mensagens[s.mensagens.length - 1]; return "<a class='linha' href='#solicitacao/" + s.id + "'><div class='info'><b>" + (!s.lidaDono ? "<i class='ponto'></i>" : "") + esc(s.tipo) + " · " + esc(c ? c.inquilino : "") + "</b><span>" + (u.de === "dono" ? "Você: " : "") + esc(u.texto).slice(0, 80) + " · " + quando(u.data) + "</span></div>" + seloSol(s) + "<span class='seta'>›</span></a>"; }).join("") + "</div>" : "<div class='vazio'>Nenhuma solicitação ainda. Quando um inquilino pedir algo pelo app, aparece aqui.</div>");
  }
  function htmlConversa(s, souInq) {
    return "<div class='conversa'>" + s.mensagens.map(function (m) { var meu = souInq ? m.de === "inq" : m.de === "dono"; return "<div class='msg " + (meu ? "eu" : "ele") + "'>" + (m.foto ? "<img src='" + m.foto + "' alt=''>" : "") + (m.texto ? "<p>" + esc(m.texto).replace(/\n/g, "<br>") + "</p>" : "") + "<small>" + (meu ? "Você" : (m.de === "dono" ? esc(D.ajustes.negocio) : "Inquilino")) + " · " + quando(m.data) + "</small></div>"; }).join("") + "</div>" +
      "<div class='responder'><textarea id='txtMsg' placeholder='Escreva sua mensagem'></textarea><div class='botoes'><label class='btn'>📷 Foto<input type='file' id='fotoMsg' accept='image/*' hidden></label><button class='btn pri' data-enviarmsg='" + s.id + "|" + (souInq ? "inq" : "dono") + "'>Enviar</button></div><div class='fotos' id='prevMsg'></div></div>";
  }
  function telaSolicitacao(sid) {
    var s = D.solicitacoes.filter(function (x) { return x.id === sid; })[0]; if (!s) return "<div class='vazio'>Não encontrada.</div>";
    if (!s.lidaDono) { s.lidaDono = true; salvar(); }
    var c = contrato(s.contratoId);
    return "<button class='voltar' onclick='history.back()'>‹ Voltar</button><div class='linha-topo'><div><h1>" + esc(s.tipo) + "</h1><p class='sub' style='margin:0'><a href='#ficha/" + c.pessoaId + "'>" + esc(c.inquilino) + "</a> · " + esc(imovel(c.imovelId).nome) + "</p></div>" + seloSol(s) + "</div>" +
      "<div class='filtros'>" + [["aberta", "Aberta"], ["andamento", "Em andamento"], ["resolvida", "Resolvida"]].map(function (x) { return "<button data-statussol='" + s.id + "|" + x[0] + "' class='" + (s.status === x[0] ? "on" : "") + "'>" + x[1] + "</button>"; }).join("") + "</div>" +
      htmlConversa(s, false) + (c.telefone ? "<div class='botoes'><a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(c.telefone, "Olá, " + c.inquilino.split(" ")[0] + "! Respondi sua solicitação no app: " + linkBase() + "?inquilino=" + idLink(c)) + "'>Avisar no WhatsApp que respondeu</a></div>" : "");
  }
  var fotoMsg = "";
  function enviarMsg(sid, de) {
    var s = D.solicitacoes.filter(function (x) { return x.id === sid; })[0], t = $("#txtMsg").value.trim();
    if (!t && !fotoMsg) return toast("Escreva a mensagem.");
    s.mensagens.push({ de: de, texto: t, data: new Date().toISOString(), foto: fotoMsg }); fotoMsg = "";
    if (de === "inq") { s.lidaDono = false; if (s.status === "resolvida") s.status = "aberta"; } else { s.lidaInq = false; if (s.status === "aberta") s.status = "andamento"; }
    salvar();
  }

  // ---------- tela "Mais" (celular) ----------
  function telaMais() {
    var n = naoLidasDono();
    var nA = alertasDoDia().filter(function (x) { return !x.enviado; }).length;
    var it = [["#alertas", "Alertas de WhatsApp", nA ? "<span class='selo atraso'>" + nA + " hoje</span>" : ""], ["#juridico", "Jurídico (contratos e documentos)", ""], ["#financeiro", "Financeiro", ""], ["#novocontrato", "Novo contrato de aluguel", ""], ["#solicitacoes", "Solicitações dos inquilinos", n ? "<span class='selo atraso'>" + n + " nova" + (n > 1 ? "s" : "") + "</span>" : ""], ["#vistorias", "Vistorias", ""], ["#recibos", "Recibos emitidos", ""], ["#ajustes", "Ajustes, marca e senha", ""], ["manual.html", "Manual de uso", ""]];
    return "<h1>Mais</h1><div class='lista' style='margin-top:12px'>" + it.map(function (x) { return "<a class='linha' href='" + x[0] + "'" + (x[0].indexOf("#") ? " target='_blank'" : "") + "><div class='info'><b>" + x[1] + "</b></div>" + (x[2] || "<span></span>") + "<span class='seta'>›</span></a>"; }).join("") + "</div>";
  }

  // ---------- imóvel: cadastro completo e fotos ----------
  function galeria(im) {
    var f = im.fotos || [];
    return "<div class='galeria'>" + f.map(function (u, i) { return "<figure><img src='" + u + "' alt='' data-verfoto='" + im.id + "|" + i + "'><button class='x' data-apagarfoto='" + im.id + "|" + i + "' aria-label='Apagar foto'>×</button></figure>"; }).join("") +
      "<label class='add-foto'>+<span>Fotos</span><input type='file' id='fotosImovel' data-imovel='" + im.id + "' accept='image/*' multiple hidden></label></div>";
  }
  function fichaImovel(im) {
    function lin(r, v) { return v ? "<tr><td>" + r + "</td><td>" + v + "</td></tr>" : ""; }
    var t = lin("Quartos", im.quartos) + lin("Banheiros", im.banheiros) + lin("Vagas", im.vagas) + lin("Área", im.area ? im.area + " m²" : "") + lin("Aluguel sugerido", im.valorSugerido ? reais(im.valorSugerido) : "") + lin("IPTU (ano)", im.iptu ? reais(im.iptu) : "") + lin("Inscrição / matrícula", esc(im.matricula)) + lin("Instalação de água", esc(im.agua)) + lin("Instalação de luz", esc(im.luz));
    return t ? "<div class='cartao'><table class='tabela'>" + t + "</table>" + (im.obs ? "<div class='nota' style='margin:12px 0 0'>" + esc(im.obs) + "</div>" : "") + "</div>" : (im.obs ? "<div class='nota'>" + esc(im.obs) + "</div>" : "");
  }

  // ---------- formulários ----------
  function formImovel(iid) {
    var im = iid ? imovel(iid) : { nome: "", tipo: "Casa", bairro: "", obs: "", fotos: [] };
    function campo(idc, rot, v, extra) { return "<div><label>" + rot + "</label><input id='" + idc + "' value='" + esc(v == null ? "" : v) + "' " + (extra || "") + "></div>"; }
    modal("<h1>" + (iid ? "Editar imóvel" : "Cadastrar imóvel") + "</h1><label>Endereço completo</label><input id='fNome' value='" + esc(im.nome) + "' placeholder='Ex.: Casa Rua Goiás, 45'>" +
      "<div class='duas'><div><label>Tipo</label><select id='fTipo'>" + ["Casa", "Apartamento", "Kitnet", "Comercial", "Galpão", "Lote", "Rural"].map(function (t) { return "<option" + (t === im.tipo ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></div>" + campo("fBairro", "Bairro", im.bairro) + "</div>" +
      "<div class='tres'>" + campo("fQua", "Quartos", im.quartos, "inputmode='numeric'") + campo("fBan", "Banheiros", im.banheiros, "inputmode='numeric'") + campo("fVag", "Vagas", im.vagas, "inputmode='numeric'") + "</div>" +
      "<div class='duas'>" + campo("fArea", "Área (m²)", im.area, "inputmode='decimal'") + campo("fSug", "Aluguel sugerido (R$)", im.valorSugerido, "inputmode='decimal'") + "</div>" +
      "<div class='duas'>" + campo("fIptu", "IPTU por ano (R$)", im.iptu, "inputmode='decimal'") + campo("fMat", "Inscrição / matrícula", im.matricula) + "</div>" +
      "<div class='duas'>" + campo("fAgua", "Nº instalação de água", im.agua) + campo("fLuz", "Nº instalação de luz", im.luz) + "</div>" +
      "<label>Observações</label><textarea id='fObs'>" + esc(im.obs) + "</textarea>" +
      (iid ? "" : "<label>Fotos do imóvel</label><input type='file' id='fFotos' accept='image/*' multiple><div class='fotos' id='prevFotos'></div>") +
      "<div class='botoes'><button class='btn pri grande' id='okImovel'>Salvar imóvel</button></div>" + (iid ? "<div class='botoes'><button class='btn perigo' id='apagaImovel'>Apagar imóvel</button></div>" : ""));
    var novas = [];
    if ($("#fFotos")) $("#fFotos").onchange = function (e) { Array.prototype.forEach.call(e.target.files, function (f) { reduzir(f, function (u) { novas.push(u); $("#prevFotos").innerHTML += "<img src='" + u + "'>"; }); }); };
    function n(s) { return parseFloat(String($(s).value).replace(/\./g, "").replace(",", ".")) || ""; }
    $("#okImovel").onclick = function () {
      if (!$("#fNome").value.trim()) return toast("Escreva o endereço.");
      var novo = !iid; if (novo) { im.id = id(); D.imoveis.push(im); }
      im.nome = $("#fNome").value.trim(); im.tipo = $("#fTipo").value; im.bairro = $("#fBairro").value.trim(); im.obs = $("#fObs").value;
      im.quartos = $("#fQua").value; im.banheiros = $("#fBan").value; im.vagas = $("#fVag").value; im.area = n("#fArea"); im.valorSugerido = n("#fSug"); im.iptu = n("#fIptu");
      im.matricula = $("#fMat").value.trim(); im.agua = $("#fAgua").value.trim(); im.luz = $("#fLuz").value.trim();
      im.fotos = (im.fotos || []).concat(novas);
      salvar(); fecharModal(); if (novo) location.hash = "imovel/" + im.id; else desenhar(); toast("Imóvel salvo.");
    };
    if (iid) $("#apagaImovel").onclick = function () { if (!confirm("Apagar este imóvel e tudo dele?")) return; D.imoveis = D.imoveis.filter(function (x) { return x.id !== iid; }); var cs = D.contratos.filter(function (c) { return c.imovelId === iid; }).map(function (c) { return c.id; }); D.contratos = D.contratos.filter(function (c) { return c.imovelId !== iid; }); D.pagamentos = D.pagamentos.filter(function (p) { return cs.indexOf(p.contratoId) < 0; }); D.vistorias = D.vistorias.filter(function (v) { return v.imovelId !== iid; }); salvar(); fecharModal(); location.hash = "imoveis"; };
  }

  function formContrato(iid, cid, pessoaPre) {
    var c = cid ? contrato(cid) : { pessoaId: pessoaPre || "", imovelId: iid || "", valor: "", diaVenc: 10, inicio: iso(HOJE), fim: iso(new Date(HOJE.getFullYear() + 1, HOJE.getMonth(), HOJE.getDate())), garantia: "Sem garantia", caucao: 0, indice: "IGP-M", multa: 10, finalidade: "Residencial", extras: "" };
    if (!cid && iid && imovel(iid).valorSugerido) c.valor = imovel(iid).valorSugerido;
    var livres = D.pessoas.filter(function (p) { return p.id === c.pessoaId || !contratosDa(p.id).some(function (x) { return x.ativo; }); });
    var vagos = D.imoveis.filter(function (im) { return im.id === c.imovelId || !contratoDo(im.id); });
    modal("<h1>" + (cid ? "Editar contrato" : "Novo contrato") + "</h1>" +
      "<label>Inquilino</label><select id='cPes'><option value=''>+ Cadastrar inquilino novo</option>" + livres.map(function (p) { return "<option value='" + p.id + "'" + (p.id === c.pessoaId ? " selected" : "") + ">" + esc(p.nome) + "</option>"; }).join("") + "</select>" +
      "<label>Imóvel</label><select id='cIm'>" + vagos.map(function (im) { return "<option value='" + im.id + "'" + (im.id === c.imovelId ? " selected" : "") + ">" + esc(im.nome) + "</option>"; }).join("") + "</select>" +
      "<div class='duas'><div><label>Valor do aluguel</label><input id='cValor' inputmode='decimal' value='" + c.valor + "'></div><div><label>Vence todo dia</label><input id='cDia' type='number' min='1' max='31' value='" + c.diaVenc + "'></div></div>" +
      "<div class='duas'><div><label>Início</label><input id='cIni' type='date' value='" + c.inicio + "'></div><div><label>Fim</label><input id='cFim' type='date' value='" + c.fim + "'></div></div>" +
      "<div class='duas'><div><label>Finalidade</label><select id='cFin'><option" + (c.finalidade === "Residencial" ? " selected" : "") + ">Residencial</option><option" + (c.finalidade === "Comercial" ? " selected" : "") + ">Comercial</option></select></div><div><label>Garantia</label><select id='cGar'>" + ["Sem garantia", "Fiador", "Caução", "Seguro fiança"].map(function (g) { return "<option" + (g === c.garantia ? " selected" : "") + ">" + g + "</option>"; }).join("") + "</select></div></div>" +
      "<div class='tres'><div><label>Caução (R$)</label><input id='cCau' inputmode='decimal' value='" + (c.caucao || "") + "'></div><div><label>Reajuste</label><select id='cInd'>" + ["IGP-M", "IPCA", "INPC"].map(function (g) { return "<option" + (g === c.indice ? " selected" : "") + ">" + g + "</option>"; }).join("") + "</select></div><div><label>Multa atraso %</label><input id='cMul' inputmode='decimal' value='" + c.multa + "'></div></div>" +
      "<label>Condições especiais (opcional)</label><textarea id='cExt' placeholder='Ex.: o inquilino pode ter um animal de pequeno porte'>" + esc(c.extras) + "</textarea>" +
      "<div class='botoes'><button class='btn pri grande' id='okContrato'>Salvar contrato</button></div>");
    function num(s) { return parseFloat(String($(s).value).replace(/\./g, "").replace(",", ".")) || 0; }
    $("#okContrato").onclick = function () {
      var v = num("#cValor"); if (!v) return toast("Coloque o valor do aluguel."); if (!$("#cIm").value) return toast("Cadastre um imóvel vago primeiro.");
      var vals = { imovelId: $("#cIm").value, valor: v, diaVenc: +$("#cDia").value || 10, inicio: $("#cIni").value, fim: $("#cFim").value, finalidade: $("#cFin").value, garantia: $("#cGar").value, caucao: num("#cCau"), indice: $("#cInd").value, multa: num("#cMul"), extras: $("#cExt").value };
      function grava(p) {
        if (!cid) { c.id = id(); c.ativo = true; c.assinatura = "nao"; c.assinadoEm = ""; D.contratos.push(c); }
        c.pessoaId = p.id; c.inquilino = p.nome; c.telefone = p.telefone; c.cpf = p.cpf;
        Object.keys(vals).forEach(function (k) { c[k] = vals[k]; });
        D.pagamentos.forEach(function (q) { if (q.contratoId === c.id && !q.pagoEm) { q.valor = c.valor; var dv = data(q.venc); q.venc = iso(vencDoMes(dv.getFullYear(), dv.getMonth(), c.diaVenc)); } });
        gerarParcelas(); salvar(); location.hash = "contrato/" + c.id; desenhar(); toast("Contrato salvo. Confira e mande para assinar.");
      }
      var pid = $("#cPes").value;
      if (pid) { fecharModal(); grava(pessoa(pid)); } else { fecharModal(); formPessoa(null, grava); }
    };
  }

  function formRenovar(cid) {
    var c = contrato(cid), fim = data(c.fim);
    var novoFim = iso(new Date(fim.getFullYear() + 1, fim.getMonth(), fim.getDate()));
    modal("<h1>Renovar contrato</h1><p class='sub'>" + esc(c.inquilino) + " · " + esc(imovel(c.imovelId).nome) + "</p><div class='duas'><div><label>Reajuste (%)</label><input id='rPct' inputmode='decimal' value='4.5'></div><div><label>Novo valor</label><input id='rValor' inputmode='decimal' value='" + (c.valor * 1.045).toFixed(2) + "'></div></div>" +
      "<label>Novo fim do contrato</label><input type='date' id='rFim' value='" + novoFim + "'><p class='sub'>O inquilino recebe um link e assina pelo celular, com o dedo. Você não precisa correr atrás.</p><div class='botoes'><button class='btn zap grande' id='okRenovar'>Renovar e mandar para assinar</button></div>");
    $("#rPct").oninput = function () { $("#rValor").value = (c.valor * (1 + (parseFloat($("#rPct").value.replace(",", ".")) || 0) / 100)).toFixed(2); };
    $("#okRenovar").onclick = function () {
      c.valor = parseFloat($("#rValor").value.replace(",", ".")) || c.valor; c.fim = $("#rFim").value; c.assinatura = "aguardando"; c.assinadoEm = "";
      gerarParcelas(); salvar(); fecharModal(); mandarAssinatura(cid);
    };
  }
  function linkBase() { return location.origin + location.pathname; }
  function mandarAssinatura(cid) {
    var c = contrato(cid), im = imovel(c.imovelId); if (c.assinatura === "nao") c.assinatura = "aguardando"; salvar();
    var texto = D.ajustes.msgs.renovar.replace(/{nome}/g, c.inquilino.split(" ")[0]).replace(/{imovel}/g, im.nome).replace(/{fim}/g, br(c.fim)).replace(/{link}/g, linkBase() + "?assinar=" + idLink(c)).replace(/{dono}/g, D.ajustes.dono);
    modal("<h1>Mandar para assinar</h1><div class='mensagem'>" + esc(texto) + "</div><div class='botoes'><a class='btn zap grande' target='_blank' rel='noopener' href='" + linkZap(c.telefone, texto) + "'>Enviar pelo WhatsApp</a><a class='btn grande' href='?assinar=" + idLink(c) + "' target='_blank'>Ver a tela de assinatura</a></div>");
    desenhar();
  }

  function formVistoria(iid) {
    modal("<h1>Nova vistoria</h1><label>Imóvel</label><select id='vIm'>" + D.imoveis.map(function (im) { return "<option value='" + im.id + "'" + (im.id === iid ? " selected" : "") + ">" + esc(im.nome) + "</option>"; }).join("") + "</select>" +
      "<label>Tipo</label><select id='vTipo'><option>Entrada do inquilino</option><option>Saída do inquilino</option><option>Vistoria de rotina</option></select><label>Data</label><input type='date' id='vData' value='" + iso(HOJE) + "'><label>Observações gerais</label><textarea id='vObs'></textarea><div class='botoes'><button class='btn pri grande' id='okVist'>Criar e anotar itens</button></div>");
    $("#okVist").onclick = function () { var v = { id: id(), imovelId: $("#vIm").value, tipo: $("#vTipo").value, data: $("#vData").value, obs: $("#vObs").value, itens: [] }; D.vistorias.push(v); salvar(); fecharModal(); location.hash = "vistoria/" + v.id; };
  }
  function formItem(vid) {
    modal("<h1>Anotar item</h1><label>Cômodo</label><select id='iCom'>" + ["Sala", "Cozinha", "Quarto 1", "Quarto 2", "Quarto 3", "Banheiro", "Área de serviço", "Garagem", "Quintal", "Fachada", "Telhado", "Outro"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + "</select>" +
      "<label>O que foi visto</label><textarea id='iProb' placeholder='Ex.: rachadura na parede ao lado da janela'></textarea><label>Foto</label><input type='file' id='iFoto' accept='image/*' capture='environment'><div class='fotos' id='prevFoto'></div>" +
      "<label class='check'><input type='checkbox' id='iOk'> Está em bom estado (só registro)</label><div class='botoes'><button class='btn pri grande' id='okItem'>Salvar item</button></div>");
    var foto = "";
    $("#iFoto").onchange = function (e) { reduzir(e.target.files[0], function (u) { foto = u; $("#prevFoto").innerHTML = "<img src='" + u + "'>"; }); };
    $("#okItem").onclick = function () {
      var v = D.vistorias.filter(function (x) { return x.id === vid; })[0], ok = $("#iOk").checked;
      v.itens.push({ id: id(), comodo: $("#iCom").value, problema: $("#iProb").value || (ok ? "Em bom estado" : ""), foto: foto, resolvido: ok, resolvidoEm: ok ? iso(HOJE) : "", fotoDepois: "", custo: 0 });
      salvar(); fecharModal(); desenhar();
    };
  }
  function formResolver(vid, iid) {
    modal("<h1>Marcar como resolvido</h1><label>Foto de depois do conserto</label><input type='file' id='rFoto' accept='image/*' capture='environment'><div class='fotos' id='prevR'></div><label>Quanto custou (opcional)</label><input id='rCusto' inputmode='decimal' placeholder='0,00'><p class='sub'>Se colocar o valor, ele entra sozinho no Caixa como despesa do imóvel.</p><div class='botoes'><button class='btn pri grande' id='okRes'>Salvar</button></div>");
    var foto = "";
    $("#rFoto").onchange = function (e) { reduzir(e.target.files[0], function (u) { foto = u; $("#prevR").innerHTML = "<img src='" + u + "'>"; }); };
    $("#okRes").onclick = function () {
      var v = D.vistorias.filter(function (x) { return x.id === vid; })[0], it = v.itens.filter(function (x) { return x.id === iid; })[0];
      var custo = parseFloat(($("#rCusto").value || "0").replace(/\./g, "").replace(",", ".")) || 0;
      it.resolvido = true; it.resolvidoEm = iso(HOJE); it.fotoDepois = foto; it.custo = custo;
      if (custo) D.caixa.push({ id: id(), tipo: "saida", imovelId: v.imovelId, categoria: "Manutenção", descricao: it.comodo + ": " + it.problema, valor: custo, data: iso(HOJE) });
      salvar(); fecharModal(); desenhar(); toast("Resolvido e registrado.");
    };
  }
  function formLancar(iid, tipoIni) {
    modal("<h1>Lançar no financeiro</h1><div class='filtros'><button class='" + (tipoIni !== "entrada" ? "on" : "") + "' data-t='saida'>Despesa (saída)</button><button class='" + (tipoIni === "entrada" ? "on" : "") + "' data-t='entrada'>Receita (entrada)</button></div>" +
      "<label>Imóvel</label><select id='lIm'><option value=''>Geral (sem imóvel)</option>" + D.imoveis.map(function (im) { return "<option value='" + im.id + "'" + (im.id === iid ? " selected" : "") + ">" + esc(im.nome) + "</option>"; }).join("") + "</select>" +
      "<div class='duas'><div><label>Tipo</label><select id='lCat'>" + ["Manutenção", "IPTU", "Condomínio", "Água e luz (vago)", "Material", "Mão de obra", "Taxas e impostos", "Seguro", "Comissão / honorários", "Caução recebida", "Multa recebida", "Outras receitas", "Outros"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + "</select></div><div><label>Valor</label><input id='lValor' inputmode='decimal'></div></div>" +
      "<label>Descrição</label><input id='lDesc' placeholder='Ex.: troca do chuveiro'><label>Data</label><input type='date' id='lData' value='" + iso(HOJE) + "'><div class='botoes'><button class='btn pri grande' id='okLanc'>Salvar</button></div>");
    var tipo = tipoIni === "entrada" ? "entrada" : "saida";
    document.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { tipo = b.dataset.t; document.querySelectorAll("[data-t]").forEach(function (x) { x.classList.toggle("on", x === b); }); }; });
    $("#okLanc").onclick = function () {
      var v = parseFloat(($("#lValor").value || "").replace(/\./g, "").replace(",", "."));
      if (!v) return toast("Coloque o valor.");
      D.caixa.push({ id: id(), tipo: tipo, imovelId: $("#lIm").value, categoria: $("#lCat").value, descricao: $("#lDesc").value || $("#lCat").value, valor: v, data: $("#lData").value });
      salvar(); fecharModal(); desenhar(); toast("Lançado.");
    };
  }
  function reduzir(arq, cb) {
    if (!arq) return; var r = new FileReader();
    r.onload = function () { var img = new Image(); img.onload = function () { var m = 900, k = Math.min(1, m / Math.max(img.width, img.height)), cv = document.createElement("canvas"); cv.width = img.width * k; cv.height = img.height * k; cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); cb(cv.toDataURL("image/jpeg", 0.72)); }; img.src = r.result; };
    r.readAsDataURL(arq);
  }
  function baixar(nome, texto, tipo) { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([texto], { type: tipo })); a.download = nome; a.click(); }

  // ---------- eventos ----------
  function ligar() {
    var t = $("#tela");
    var bs = $("#busca", t); if (bs) { bs.oninput = function () { buscaTxt = bs.value; var pos = bs.selectionStart; desenhar(); var n = $("#busca"); n.focus(); n.setSelectionRange(pos, pos); }; }
    t.onclick = function (e) {
      var vf = e.target.closest("[data-verfoto]"); if (vf) { var a2 = vf.dataset.verfoto.split("|"); modal("<img src='" + imovel(a2[0]).fotos[+a2[1]] + "' style='width:100%;border-radius:12px'>"); return; }
      var b = e.target.closest("button,[data-novoimovel]"); if (!b) return; var d = b.dataset;
      if (d.filtro) { filtroAlug = d.filtro; desenhar(); }
      else if (d.pagar) formRecebimento(d.pagar);
      else if (d.desfazer) { if (!confirm("Desfazer este recebimento? O recibo deixa de valer.")) return; var q = D.pagamentos.filter(function (x) { return x.id === d.desfazer; })[0]; q.pagoEm = ""; q.valorPago = 0; delete q.recibo; salvar(); desenhar(); }
      else if (d.aviso) abrirAviso(d.aviso);
      else if (d.recibo) recibo(d.recibo);
      else if ("novoimovel" in d) formImovel();
      else if (d.editarimovel) formImovel(d.editarimovel);
      else if (d.novocontrato) location.hash = "novocontrato/" + d.novocontrato;
      else if ("novocontratogeral" in d) location.hash = "novocontrato";
      else if (d.filtrojur) { filtroJur = d.filtrojur; desenhar(); }
      else if ("disparar" in d) dispararProximo();
      else if (d.docjur) { var dj = d.docjur.split("|"); docJuridico(dj[0], dj[1]); }
      else if (d.reajuste) pedirReajuste(d.reajuste);
      else if (d.lancartipo) formLancar("", d.lancartipo);
      else if ("novapessoa" in d) formPessoa();
      else if (d.editarpessoa) formPessoa(d.editarpessoa);
      else if (d.alugarpara) { prePessoa = d.alugarpara; location.hash = "novocontrato"; }
      else if (d.apagardoc) { var ad = d.apagardoc.split("|"); if (confirm("Apagar este documento?")) { pessoa(ad[0]).docs.splice(+ad[1], 1); salvar(); desenhar(); } }
      else if ("imprimir" in d) imprimir();
      else if (d.enviarmsg) { var em = d.enviarmsg.split("|"); enviarMsg(em[0], em[1]); if (em[1] === "inq") telaPortal(new URLSearchParams(location.search).get("inquilino")); else desenhar(); }
      else if (d.statussol) { var st = d.statussol.split("|"); D.solicitacoes.filter(function (x) { return x.id === st[0]; })[0].status = st[1]; salvar(); desenhar(); }
      else if (d.apagarfoto) { var af = d.apagarfoto.split("|"); if (confirm("Apagar esta foto?")) { imovel(af[0]).fotos.splice(+af[1], 1); salvar(); desenhar(); } }
      else if (d.abrirsol) { var qs = new URLSearchParams(location.search); qs.set("sol", d.abrirsol); history.pushState(null, "", "?" + qs.toString()); telaPortal(qs.get("inquilino")); }
      else if (d.novasol) { var tx2 = $("#txtSol").value.trim(); if (!tx2) return toast("Escreva o que precisa."); var ns = { id: id(), contratoId: d.novasol, tipo: $("#tipoSol").value, status: "aberta", lidaDono: false, lidaInq: true, mensagens: [{ de: "inq", texto: tx2, data: new Date().toISOString(), foto: fotoMsg }] }; fotoMsg = ""; D.solicitacoes.push(ns); salvar(); telaPortal(d.novasol); toast("Enviado ao proprietário."); }
      else if (d.vercontrato) modal(textoContrato(contrato(d.vercontrato)) + "<div class='botoes'><button class='btn pri' data-imprimir>Imprimir / salvar PDF</button></div>");
      else if (d.reciboinq) recibo(d.reciboinq, true);
      else if (d.editarcontrato) formContrato(null, d.editarcontrato);
      else if (d.renovar) formRenovar(d.renovar);
      else if (d.assinatura) mandarAssinatura(d.assinatura);
      else if (d.encerrar) { if (confirm("Encerrar o contrato? O imóvel fica vago e o histórico continua guardado.")) { contrato(d.encerrar).ativo = false; salvar(); desenhar(); } }
      else if (d.linkinq) { var c = contrato(d.linkinq), txt = "Olá, " + c.inquilino.split(" ")[0] + "! Por este link você acompanha seus aluguéis, a vistoria e pode pedir consertos: " + linkBase() + "?inquilino=" + idLink(c); window.open(linkZap(c.telefone, txt), "_blank"); }
      else if ("novavistoria" in d) formVistoria(d.novavistoria);
      else if (d.novoitem) formItem(d.novoitem);
      else if (d.resolver) { var r = d.resolver.split("|"); formResolver(r[0], r[1]); }
      else if (d.apagaritem) { var a = d.apagaritem.split("|"), v = D.vistorias.filter(function (x) { return x.id === a[0]; })[0]; if (confirm("Apagar este item?")) { v.itens = v.itens.filter(function (x) { return x.id !== a[1]; }); salvar(); desenhar(); } }
      else if (d.apagarvistoria) { if (confirm("Apagar a vistoria inteira?")) { D.vistorias = D.vistorias.filter(function (x) { return x.id !== d.apagarvistoria; }); salvar(); history.back(); } }
      else if ("lancar" in d) formLancar(d.lancar);
      else if (d.apagarcaixa) { if (confirm("Apagar este lançamento?")) { D.caixa = D.caixa.filter(function (x) { return x.id !== d.apagarcaixa; }); salvar(); desenhar(); } }
      else if (d.mes) { mesCaixa = mesFin = d.mes; desenhar(); }
      else if (d.chamado) { D.chamados.filter(function (x) { return x.id === d.chamado; })[0].status = "resolvido"; salvar(); desenhar(); }
      else if (d.enviarchamado) { var tx = $("#txtChamado").value.trim(); if (!tx) return toast("Escreva o que precisa."); D.chamados.push({ id: id(), contratoId: d.enviarchamado, texto: tx, data: iso(HOJE), status: "aberto" }); salvar(); telaPortal(d.enviarchamado); toast("Pedido enviado ao proprietário."); }
      else if ("copiarpix" in d) { navigator.clipboard && navigator.clipboard.writeText(D.ajustes.pix); toast("PIX copiado."); }
      else if ("planilha" in d) planilha();
      else if ("copia" in d) baixar("leal-gestao-copia-" + iso(HOJE) + ".json", JSON.stringify(D), "application/json");
      else if ("zerar" in d) { if (confirm("Apagar tudo e começar do zero? (Baixe uma cópia antes, se quiser guardar.)")) { zerarDados(); location.hash = "imoveis"; desenhar(); } }
      else if ("salvarajustes" in d) salvarAjustes();
    };
    var rs = $("#restaurar"); if (rs) rs.onchange = function (e) { var f = e.target.files[0], r = new FileReader(); r.onload = function () { try { var x = JSON.parse(r.result); if (!x.imoveis) throw 0; D = x; salvar(); toast("Cópia restaurada."); location.hash = "inicio"; desenhar(); } catch (er) { toast("Arquivo inválido."); } }; r.readAsText(f); };
    var ax = $("#anexo"); if (ax) ax.onchange = function (e) { var f = e.target.files[0], pid = ax.dataset.pessoa; if (!f) return; if (/^image\//.test(f.type)) reduzir(f, function (u) { pessoa(pid).docs.push({ nome: f.name, tipo: "img", data: u }); salvar(); desenhar(); }); else { if (f.size > 1500000) return toast("PDF grande demais (máx. 1,5 MB). Mande foto."); var r2 = new FileReader(); r2.onload = function () { pessoa(pid).docs.push({ nome: f.name, tipo: "pdf", data: r2.result }); salvar(); desenhar(); }; r2.readAsDataURL(f); } };
    var fm = $("#fotoMsg"); if (fm) fm.onchange = function (e) { reduzir(e.target.files[0], function (u) { fotoMsg = u; $("#prevMsg").innerHTML = "<img src='" + u + "'>"; }); };
    var fi = $("#fotosImovel"); if (fi) fi.onchange = function (e) { var im = imovel(fi.dataset.imovel), fs = Array.prototype.slice.call(e.target.files), n = fs.length; im.fotos = im.fotos || []; fs.forEach(function (f) { reduzir(f, function (u) { im.fotos.push(u); if (--n === 0) { salvar(); desenhar(); toast("Fotos guardadas."); } }); }); };
    var lg = $("#aLogo"); if (lg) lg.onchange = function (e) { reduzir(e.target.files[0], function (u) { D.ajustes.logo = u; salvar(); aplicarMarca(); toast("Logo colocada."); }); };
  }
  function salvarAjustes() {
    var a = D.ajustes;
    a.negocio = $("#aNegocio").value.trim() || "Leal Gestão"; a.dono = $("#aDono").value.trim(); a.cor = $("#aCor").value; a.pix = $("#aPix").value.trim(); a.telefone = $("#aTel").value.trim(); a.locadorNome = $("#aLocNome").value.trim(); a.locadorDoc = $("#aLocDoc").value.trim(); a.cidade = $("#aCidade").value.trim() || "Coromandel-MG"; a.locadorEndereco = $("#aLocEnd").value.trim(); if (a.pin !== $("#aPin").value) { a.pin = $("#aPin").value; sessionStorage.setItem("lg_ok", "1"); }
    a.diasAntes = Math.max(1, +$("#aDias").value || 5); a.avisoNoDia = $("#aDia").checked;
    a.diasDepois = $("#aDepois").value.split(/[,; ]+/).map(Number).filter(Boolean);
    a.msgs = { antes: $("#mAntes").value, dia: $("#mDia").value, atraso: $("#mAtraso").value, renovar: $("#mRenovar").value };
    salvar(); aplicarMarca(); toast("Ajustes salvos.");
  }
  function planilha() {
    var linhas = [["Imóvel", "Inquilino", "Mês", "Vencimento", "Valor", "Pago em", "Situação"]];
    D.pagamentos.slice().sort(function (a, b) { return a.venc < b.venc ? -1 : 1; }).forEach(function (p) { var c = contrato(p.contratoId); if (!c || dif(data(p.venc), HOJE) > 40) return; linhas.push([imovel(c.imovelId).nome, c.inquilino, mesNome(p.ref), br(p.venc), String(p.valor).replace(".", ","), p.pagoEm ? br(p.pagoEm) : "", situacao(p).txt]); });
    linhas.push([]); linhas.push(["Caixa", "Data", "Tipo", "Categoria", "Descrição", "Valor"]);
    D.caixa.forEach(function (x) { linhas.push([x.imovelId && imovel(x.imovelId) ? imovel(x.imovelId).nome : "Geral", br(x.data), x.tipo, x.categoria, x.descricao, String(x.valor).replace(".", ",")]); });
    baixar("alugueis-" + iso(HOJE) + ".csv", "﻿" + linhas.map(function (l) { return l.map(function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; }).join(";"); }).join("\r\n"), "text/csv");
  }

  function imprimir() { var m = !$("#modal").hidden; document.body.classList.toggle("imprime-modal", m); window.print(); setTimeout(function () { document.body.classList.remove("imprime-modal"); }, 500); }
  // ---------- nuvem (Supabase): banco de dados, sincronização e cópia diária ----------
  // Sem config.js preenchido, o app funciona só no aparelho, como antes.
  var CFG = window.LEAL_NUVEM || {};
  var NV = { sessao: null, versao: 0, sujo: false, mud: 0, timer: null, ocupado: false, denovo: false, ultima: "", erro: "", modoInq: "", laco: false, pendInq: false };
  function nvOn() { return !!(CFG.url && CFG.chave); }
  try { NV.sessao = JSON.parse(localStorage.getItem("lg_sessao")); } catch (e) {}
  try { var st0 = JSON.parse(localStorage.getItem("lg_sync")) || {}; NV.versao = st0.versao || 0; NV.sujo = !!st0.sujo; NV.ultima = st0.ultima || ""; } catch (e) {}
  function nvGuardaEstado() { try { localStorage.setItem("lg_sync", JSON.stringify({ versao: NV.versao, sujo: NV.sujo, ultima: NV.ultima })); } catch (e) {} }
  function chaveNova() { var b = new Uint8Array(18); crypto.getRandomValues(b); return btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  function idLink(c) { if (!nvOn()) return c.id; if (!c.chave) { c.chave = chaveNova(); salvarLocal(); } return c.chave; }
  function contratoLink(x) { return contrato(x) || D.contratos.filter(function (c) { return c.chave && c.chave === x; })[0]; }

  function nvReq(metodo, caminho, corpo, extra) {
    var h = { apikey: CFG.chave, "Content-Type": "application/json" };
    h.Authorization = "Bearer " + (NV.sessao && caminho.indexOf("/auth/") !== 0 ? NV.sessao.access_token : CFG.chave);
    for (var k in (extra || {})) h[k] = extra[k];
    return fetch(CFG.url + caminho, { method: metodo, headers: h, body: corpo == null ? undefined : JSON.stringify(corpo), cache: "no-store" }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var er = new Error((j && (j.msg || j.message || j.error_description || j.error)) || ("erro " + r.status)); er.status = r.status; throw er; }
        return j;
      });
    });
  }
  function nvGuardaSessao(j) {
    var u = j.user || {};
    NV.sessao = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: j.expires_at || Math.floor(Date.now() / 1000 + (j.expires_in || 3600)), email: u.email || (NV.sessao && NV.sessao.email) || "", uid: u.id || (NV.sessao && NV.sessao.uid) || "" };
    localStorage.setItem("lg_sessao", JSON.stringify(NV.sessao));
  }
  function nvToken() {
    if (!NV.sessao) return Promise.reject(new Error("sem login"));
    if (NV.sessao.expires_at - 90 > Date.now() / 1000) return Promise.resolve();
    return nvReq("POST", "/auth/v1/token?grant_type=refresh_token", { refresh_token: NV.sessao.refresh_token }).then(nvGuardaSessao, function (e) {
      if (e.status === 400 || e.status === 401) nvSair(true);
      throw e;
    });
  }
  function nvSair(expirou) {
    NV.sessao = null; localStorage.removeItem("lg_sessao");
    if (expirou) toast("Entre de novo na nuvem: Ajustes › Nuvem.");
    nvStatus();
  }
  function nvErro(e) {
    NV.erro = !e.status ? "Sem internet agora: está tudo guardado no aparelho e vai para a nuvem quando a internet voltar." : nvMsgErro(e);
    if (e.status && e.status !== 401) console.warn("nuvem:", e.message);
    nvStatus();
  }
  function nvMsgErro(e) {
    var m = String(e.message || "");
    if (/Invalid login/i.test(m)) return "E-mail ou senha errados.";
    if (/not confirmed/i.test(m)) return "Falta confirmar o e-mail: abra o link que chegou e depois toque em Entrar.";
    if (/already registered|already been registered/i.test(m)) return "Esse e-mail já tem conta: toque em Entrar.";
    if (/row-level|violates|permission/i.test(m)) return "Este e-mail não tem permissão neste painel.";
    if (/rate limit|too many/i.test(m)) return "Muitas tentativas. Espere alguns minutos.";
    if (!e.status) return "Sem internet.";
    return m;
  }
  function nvTextoStatus() {
    if (!NV.sessao) return "Nuvem desligada neste aparelho.";
    var t = "Conectado como <b>" + esc(NV.sessao.email) + "</b>. ";
    if (NV.erro) return t + esc(NV.erro);
    if (NV.sujo) return t + "Enviando as mudanças para a nuvem…";
    return t + (NV.ultima ? "Tudo guardado na nuvem (" + quando(NV.ultima) + ")." : "Conectado.");
  }
  function nvStatus() {
    var el = $("#nvStatus"); if (el) el.innerHTML = nvTextoStatus();
    var lp = document.querySelector(".lateral-pe span");
    if (lp && nvOn()) lp.textContent = !NV.sessao ? "🔒 Painel particular" : NV.erro ? "☁ Nuvem: sem conexão" : NV.sujo ? "☁ Nuvem: enviando…" : "☁ Nuvem: tudo guardado";
  }

  // fotos e documentos vão à parte (tabela leal_fotos); no painel fica só "lgfoto:<id>"
  function nvHash(s) { var a = 2166136261, b = 5381; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = ((b << 5) + b + c) | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); }
  function nvSeparar(o, fotos) {
    if (typeof o === "string") { if (o.length > 300 && o.indexOf("data:") === 0) { var h = nvHash(o); fotos[h] = o; return "lgfoto:" + h; } return o; }
    if (Array.isArray(o)) return o.map(function (x) { return nvSeparar(x, fotos); });
    if (o && typeof o === "object") { var r = {}; for (var k in o) r[k] = nvSeparar(o[k], fotos); return r; }
    return o;
  }
  function nvRefs(o, ids) {
    if (typeof o === "string") { if (o.indexOf("lgfoto:") === 0) ids[o.slice(7)] = 1; }
    else if (o && typeof o === "object") for (var k in o) nvRefs(o[k], ids);
    return ids;
  }
  function nvJuntar(o, fotos) {
    if (typeof o === "string") return o.indexOf("lgfoto:") === 0 ? (fotos[o.slice(7)] || "") : o;
    if (Array.isArray(o)) return o.map(function (x) { return nvJuntar(x, fotos); });
    if (o && typeof o === "object") { var r = {}; for (var k in o) r[k] = nvJuntar(o[k], fotos); return r; }
    return o;
  }
  function nvFotosOk() { try { return JSON.parse(localStorage.getItem("lg_fotos_ok")) || {}; } catch (e) { return {}; } }
  function nvSubirFotos(ids, fotos, ok) {
    var lote = ids.splice(0, 6);
    if (!lote.length) return Promise.resolve();
    return nvReq("POST", "/rest/v1/leal_fotos?on_conflict=dono,id", lote.map(function (k) { return { dono: NV.sessao.uid, id: k, data: fotos[k] }; }), { Prefer: "resolution=ignore-duplicates,return=minimal" }).then(function () {
      lote.forEach(function (k) { ok[k] = 1; }); try { localStorage.setItem("lg_fotos_ok", JSON.stringify(ok)); } catch (e) {}
      return nvSubirFotos(ids, fotos, ok);
    });
  }
  function nvBaixarFotos(d) {
    var ids = Object.keys(nvRefs(d, {})), fotos = {}, ok = nvFotosOk();
    // as que já estão no aparelho não precisam vir de novo
    var locais = {}; nvSeparar(D, locais);
    ids = ids.filter(function (k) { if (locais[k]) { fotos[k] = locais[k]; return false; } return true; });
    function lote() {
      var l = ids.splice(0, 20); if (!l.length) return Promise.resolve();
      return nvReq("GET", "/rest/v1/leal_fotos?select=id,data&id=in.(" + l.join(",") + ")", null).then(function (r) { (r || []).forEach(function (x) { fotos[x.id] = x.data; ok[x.id] = 1; }); return lote(); });
    }
    return lote().then(function () { try { localStorage.setItem("lg_fotos_ok", JSON.stringify(ok)); } catch (e) {} return nvJuntar(d, fotos); });
  }

  // a parte de cada inquilino (sem senha, sem documentos, sem dados dos outros)
  function nvPortalDe(c) {
    var im = imovel(c.imovelId) || {}, imL = {}, aj = {}, pe = pessoa(c.pessoaId), peL = null;
    for (var k in im) if (k !== "fotos") imL[k] = im[k];
    for (var a in D.ajustes) if (a !== "pin") aj[a] = D.ajustes[a];
    if (pe) { peL = {}; for (var p in pe) if (p !== "docs" && p !== "obs") peL[p] = pe[p]; peL.docs = []; }
    return { versao: D.versao || 1, portal: true, ajustes: aj, imoveis: [imL], contratos: [c], pessoas: peL ? [peL] : [],
      pagamentos: D.pagamentos.filter(function (x) { return x.contratoId === c.id; }),
      solicitacoes: D.solicitacoes.filter(function (x) { return x.contratoId === c.id; }),
      vistorias: D.vistorias.filter(function (v) { return v.imovelId === im.id; }), caixa: [], avisos: [], chamados: [] };
  }
  function nvPublicarPortais() {
    var hs = {}; try { hs = JSON.parse(localStorage.getItem("lg_portal_h")) || {}; } catch (e) {}
    var linhas = [];
    D.contratos.forEach(function (c) { var dados = nvPortalDe(c), h = nvHash(JSON.stringify(dados)); if (hs[c.chave] !== h) linhas.push({ row: { dono: NV.sessao.uid, chave: c.chave, contrato_id: c.id, dados: dados, atualizado: new Date().toISOString() }, h: h }); });
    function lote() {
      var l = linhas.splice(0, 4); if (!l.length) return Promise.resolve();
      return nvReq("POST", "/rest/v1/leal_portal?on_conflict=chave", l.map(function (x) { return x.row; }), { Prefer: "resolution=merge-duplicates,return=minimal" }).then(function () {
        l.forEach(function (x) { hs[x.row.chave] = x.h; }); try { localStorage.setItem("lg_portal_h", JSON.stringify(hs)); } catch (e) {}
        return lote();
      });
    }
    return lote();
  }

  function nvMudou() {
    if (!nvOn() || NV.modoInq) return;
    NV.mud++; NV.sujo = true; nvGuardaEstado();
    if (!NV.sessao) return;
    nvStatus(); clearTimeout(NV.timer); NV.timer = setTimeout(nvEnviar, 2500);
  }
  function nvEnviar() {
    if (!nvOn() || !NV.sessao || NV.modoInq) return Promise.resolve();
    if (NV.ocupado) { NV.denovo = true; return Promise.resolve(); }
    NV.ocupado = true;
    var marca = NV.mud;
    var semChave = D.contratos.filter(function (c) { return !c.chave; });
    if (semChave.length) { semChave.forEach(function (c) { c.chave = chaveNova(); }); salvarLocal(); }
    var fotos = {}, dados = nvSeparar(D, fotos), ok = nvFotosOk();
    var novas = Object.keys(fotos).filter(function (k) { return !ok[k]; });
    return nvToken().then(function () { return nvSubirFotos(novas, fotos, ok); })
      .then(function () { return nvReq("GET", "/rest/v1/leal_dados?select=versao", null); })
      .then(function (r) {
        var v = r && r[0] ? r[0].versao : 0;
        return nvReq("POST", "/rest/v1/leal_dados?on_conflict=dono", { dono: NV.sessao.uid, dados: dados, versao: v + 1, atualizado: new Date().toISOString() }, { Prefer: "resolution=merge-duplicates,return=minimal" }).then(function () { NV.versao = v + 1; });
      })
      .then(nvPublicarPortais)
      .then(function () { NV.erro = ""; NV.ultima = new Date().toISOString(); if (NV.mud === marca) NV.sujo = false; else NV.denovo = true; nvGuardaEstado(); nvStatus(); })
      .catch(function (e) { nvErro(e); if (e.status && e.status !== 401) toast("Nuvem: " + nvMsgErro(e)); })
      .then(function () { NV.ocupado = false; if (NV.denovo) { NV.denovo = false; clearTimeout(NV.timer); NV.timer = setTimeout(nvEnviar, 1500); } });
  }
  function nvBaixar(forcar) {
    return nvToken().then(function () { return nvReq("GET", "/rest/v1/leal_dados?select=dados,versao", null); }).then(function (r) {
      if (!r || !r[0]) return "vazio";
      if (!forcar && r[0].versao <= NV.versao) return "igual";
      if (!forcar && NV.sujo) return "conflito";
      return nvBaixarFotos(r[0].dados).then(function (d) {
        D = migrarSolicitacoes(migrar(d)); gerarParcelas(); salvarLocal();
        NV.versao = r[0].versao; NV.sujo = false; NV.erro = ""; NV.ultima = new Date().toISOString(); nvGuardaEstado(); nvStatus();
        return "baixou";
      });
    });
  }
  // o que os inquilinos mandaram (pedidos, mensagens, assinatura) entra no painel
  function nvMesclar(cid, x, alvo, soInq) {
    var dd = alvo || D, c = dd.contratos.filter(function (k) { return k.id === cid; })[0], novas = 0;
    if (!c || !x) return 0;
    (x.solicitacoes || []).forEach(function (s) {
      if (!s || s.contratoId !== cid || !s.mensagens) return;
      var l = dd.solicitacoes.filter(function (y) { return y.id === s.id; })[0];
      var msgs = s.mensagens.filter(function (m) { return m.de === "inq"; });
      if (!l) { if (!msgs.length) return; dd.solicitacoes.push({ id: s.id, contratoId: cid, tipo: String(s.tipo || "Outro assunto"), status: "aberta", lidaDono: false, lidaInq: true, mensagens: msgs }); novas += msgs.length; return; }
      if (l.contratoId !== cid) return;
      var tem = {}; l.mensagens.forEach(function (m) { tem[m.data + "|" + m.de + "|" + m.texto] = 1; });
      msgs.forEach(function (m) { if (tem[m.data + "|" + m.de + "|" + m.texto]) return; l.mensagens.push(m); novas++; if (!soInq) { l.lidaDono = false; if (l.status === "resolvida") l.status = "aberta"; } });
      l.mensagens.sort(function (a, b) { return a.data < b.data ? -1 : 1; });
      if (s.lidaInq) l.lidaInq = true;
    });
    var a = x.assinatura;
    if (a && a.assinadoEm && c.assinatura !== "assinado") { c.assinatura = "assinado"; c.assinadoEm = a.assinadoEm; c.assinadoPor = a.assinadoPor; c.assinaturaImg = a.assinaturaImg; c.assinaturaRegistro = a.assinaturaRegistro; if (a.cpf) c.cpf = a.cpf; novas++; }
    return novas;
  }
  function nvEntrada() {
    return nvToken().then(function () { return nvReq("GET", "/rest/v1/leal_entrada?select=id,contrato_id,conteudo&order=id&limit=200", null); }).then(function (r) {
      if (!r || !r.length) return 0;
      var n = 0; r.forEach(function (e) { n += nvMesclar(e.contrato_id, e.conteudo); });
      salvar();
      return nvReq("DELETE", "/rest/v1/leal_entrada?id=lte." + r[r.length - 1].id, null, { Prefer: "return=minimal" }).then(function () { return n; });
    });
  }
  function redesenharSeguro() {
    var foco = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!$("#modal").hidden || foco || aba === "novocontrato" || aba === "ajustes") return;
    var y = window.scrollY; desenhar(); window.scrollTo(0, y);
  }
  function nvCiclo() {
    if (!nvOn() || !NV.sessao || NV.ocupado || NV.modoInq) return Promise.resolve();
    return nvBaixar(false).then(function (r) {
      if (r === "baixou") redesenharSeguro();
      if (r === "vazio" || r === "conflito" || NV.sujo) return nvEnviar();
    }).then(nvEntrada).then(function (n) {
      if (n) { toast(n === 1 ? "Chegou 1 novidade de inquilino." : "Chegaram " + n + " novidades de inquilinos."); redesenharSeguro(); }
      else if (!NV.sujo) return nvPublicarPortais();
    }).catch(nvErro);
  }
  function nvIniciarDono() {
    if (!nvOn() || !NV.sessao || NV.laco) return;
    NV.laco = true; nvStatus(); nvCiclo();
    setInterval(function () { if (!document.hidden) nvCiclo(); }, 45000);
    window.addEventListener("focus", function () { nvCiclo(); });
    window.addEventListener("online", function () { nvCiclo(); });
  }

  // entrar ou criar a conta da nuvem (a pessoa digita; nada fica guardado além da sessão)
  function blocoNuvem() {
    if (!nvOn()) return "";
    if (!NV.sessao) return "<h2>Nuvem e cópia automática</h2><div class='cartao'><p class='sub'>Entre para guardar tudo no banco de dados na nuvem: abre igual no celular e no computador, o inquilino acompanha pelo link dele e todo dia sai uma cópia de segurança automática.</p>" +
      "<label>E-mail</label><input id='nvEmail' type='email' autocomplete='username' inputmode='email'><label>Senha da nuvem (mínimo 6)</label><input id='nvSenha' type='password' autocomplete='current-password'>" +
      "<div class='botoes'><button class='btn pri' id='nvEntrar'>Entrar</button><button class='btn' id='nvCriar'>Criar minha conta</button></div></div>";
    return "<h2>Nuvem e cópia automática</h2><div class='cartao'><p class='sub' id='nvStatus'>" + nvTextoStatus() + "</p><p class='sub'>Todo dia, às 3h, a nuvem guarda sozinha uma cópia de tudo (as dos últimos 60 dias ficam guardadas).</p>" +
      "<div class='botoes'><button class='btn pri' id='nvAgora'>Sincronizar agora</button><button class='btn' id='nvCopias'>Cópias automáticas</button><button class='btn leve' id='nvSairBtn'>Sair da nuvem</button></div></div>";
  }
  function ligarNuvem() {
    var b;
    if ((b = $("#nvEntrar"))) b.onclick = function () { nvEntrarOuCriar(false); };
    if ((b = $("#nvCriar"))) b.onclick = function () { nvEntrarOuCriar(true); };
    if ((b = $("#nvAgora"))) b.onclick = function () { toast("Sincronizando…"); NV.sujo = true; nvEnviar().then(nvCiclo).then(function () { if (!NV.erro) toast("Tudo guardado na nuvem ✔"); desenhar(); }); };
    if ((b = $("#nvSairBtn"))) b.onclick = function () { if (confirm("Sair da nuvem neste aparelho? Os dados continuam guardados lá e neste aparelho.")) { nvSair(); desenhar(); } };
    if ((b = $("#nvCopias"))) b.onclick = nvTelaCopias;
  }
  function nvEntrarOuCriar(criar) {
    var em = $("#nvEmail").value.trim(), se = $("#nvSenha").value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return toast("Digite um e-mail válido.");
    if (se.length < 6) return toast("A senha precisa de pelo menos 6 letras ou números.");
    toast(criar ? "Criando a conta…" : "Entrando…");
    (criar ? nvReq("POST", "/auth/v1/signup?redirect_to=" + encodeURIComponent(linkBase()), { email: em, password: se }) : nvReq("POST", "/auth/v1/token?grant_type=password", { email: em, password: se })).then(function (j) {
      if (!j || !j.access_token) { modal("<h1>Confirme seu e-mail</h1><p>Mandamos um link para <b>" + esc(em) + "</b>. Abra o e-mail (veja também o spam), toque no link e depois volte aqui e toque em <b>Entrar</b>.</p>"); return; }
      nvGuardaSessao(j); return nvPrimeiraVez();
    }).catch(function (e) { toast(nvMsgErro(e)); });
  }
  function nvPrimeiraVez() {
    return nvReq("GET", "/rest/v1/leal_dados?select=versao,atualizado", null).then(function (r) {
      if (r && r[0]) {
        if (confirm("Já existem dados na nuvem (de " + new Date(r[0].atualizado).toLocaleString("pt-BR") + ").\n\nOK = trazer os dados da nuvem para este aparelho.\nCancelar = manter os deste aparelho e mandar para a nuvem.")) return nvBaixar(true);
        NV.versao = r[0].versao; NV.sujo = true; return nvEnviar();
      }
      if (D.ajustes.locadorNome === "Proprietário de exemplo" && confirm("Este aparelho está com os dados de exemplo.\n\nOK = começar a nuvem vazia, só com a sua marca.\nCancelar = mandar os dados de exemplo.")) zerarDados();
      NV.sujo = true; return nvEnviar();
    }).then(function () {
      if (!NV.erro) toast("Nuvem ligada ✔ Tudo guardado.");
      nvIniciarDono(); desenhar();
    }).catch(function (e) { nvErro(e); toast(nvMsgErro(e)); desenhar(); });
  }
  function nvTelaCopias() {
    nvToken().then(function () { return nvReq("GET", "/rest/v1/leal_copias?select=dia&order=dia.desc&limit=60", null); }).then(function (r) {
      modal("<h1>Cópias automáticas</h1><p class='sub'>A nuvem guarda uma cópia por dia. Escolha um dia para voltar tudo como estava.</p>" +
        (r && r.length ? "<div class='lista'>" + r.map(function (x) { return "<div class='linha'><div class='info'><b>" + br(x.dia) + "</b></div><div class='acoes'><button class='btn' data-nvdia='" + x.dia + "'>Restaurar</button></div></div>"; }).join("") + "</div>" : "<div class='vazio'>A primeira cópia sai hoje de madrugada, às 3h.</div>"));
      document.querySelectorAll("[data-nvdia]").forEach(function (b) { b.onclick = function () { nvRestaurar(b.dataset.nvdia); }; });
    }).catch(function (e) { toast(nvMsgErro(e)); });
  }
  function nvRestaurar(dia) {
    if (!confirm("Voltar tudo como estava em " + br(dia) + "? O que mudou depois desse dia será substituído.")) return;
    nvToken().then(function () { return nvReq("GET", "/rest/v1/leal_copias?select=dados&dia=eq." + dia, null); }).then(function (r) {
      if (!r || !r[0]) throw new Error("Cópia não encontrada.");
      return nvBaixarFotos(r[0].dados);
    }).then(function (d) { D = migrarSolicitacoes(migrar(d)); gerarParcelas(); salvar(); fecharModal(); toast("Cópia de " + br(dia) + " restaurada ✔"); location.hash = "inicio"; desenhar(); })
      .catch(function (e) { toast(nvMsgErro(e)); });
  }

  // aparelho do inquilino: lê só a parte dele pela chave do link e manda as novidades
  function nvIniciarInquilino(chave) {
    NV.modoInq = chave;
    var cache = null; try { cache = JSON.parse(localStorage.getItem("lg_inq_" + chave)); } catch (e) {}
    try { NV.pendInq = localStorage.getItem("lg_inq_pend_" + chave) === "1"; } catch (e) {}
    if (cache) { D = cache; desenhar(); } else { $("#abas").hidden = true; $("#btnAjustes").hidden = true; document.body.classList.add("portal"); $("#tela").innerHTML = "<div class='vazio'>Carregando…</div>"; }
    function ler() {
      if (NV.pendInq) nvEnviarInq();
      return nvReq("POST", "/rest/v1/rpc/leal_portal_ler", { p_chave: chave }).then(function (d) {
        if (!d) { if (!cache) $("#tela").innerHTML = "<div class='vazio'>Link inválido. Peça um novo ao proprietário.</div>"; return; }
        var meu = D && D.portal ? D : null;
        d = migrarSolicitacoes(d);
        if (meu) { var c0 = meu.contratos[0]; nvMesclar(c0.id, { solicitacoes: meu.solicitacoes, assinatura: c0.assinatura === "assinado" ? c0 : null }, d, true); }
        D = d; cache = d; try { localStorage.setItem("lg_inq_" + chave, JSON.stringify(d)); } catch (e) {}
        var foco = document.activeElement && /INPUT|TEXTAREA|SELECT|CANVAS/.test(document.activeElement.tagName);
        var escrevendo = ($("#txtSol") && $("#txtSol").value) || ($("#txtMsg") && $("#txtMsg").value) || $("#tela-ass");
        if (!foco && !escrevendo) { var y = window.scrollY; desenhar(); window.scrollTo(0, y); }
      }).catch(function () { if (!cache) $("#tela").innerHTML = "<div class='vazio'>Sem internet. Abra de novo quando estiver conectado.</div>"; });
    }
    ler();
    setInterval(function () { if (!document.hidden) ler(); }, 30000);
    window.addEventListener("focus", ler); window.addEventListener("online", ler);
  }
  function nvMudouInq() {
    try { localStorage.setItem("lg_inq_" + NV.modoInq, JSON.stringify(D)); localStorage.setItem("lg_inq_pend_" + NV.modoInq, "1"); } catch (e) {}
    NV.pendInq = true; clearTimeout(NV.timer); NV.timer = setTimeout(nvEnviarInq, 600);
  }
  function nvEnviarInq() {
    var c = D.contratos[0]; if (!c) return;
    var conteudo = { solicitacoes: D.solicitacoes.filter(function (s) { return s.contratoId === c.id && s.mensagens.some(function (m) { return m.de === "inq"; }); }).map(function (s) { return { id: s.id, contratoId: s.contratoId, tipo: s.tipo, lidaInq: s.lidaInq, mensagens: s.mensagens.filter(function (m) { return m.de === "inq"; }) }; }),
      assinatura: c.assinatura === "assinado" ? { assinadoEm: c.assinadoEm, assinadoPor: c.assinadoPor, cpf: c.cpf, assinaturaImg: c.assinaturaImg, assinaturaRegistro: c.assinaturaRegistro } : null };
    nvReq("POST", "/rest/v1/rpc/leal_portal_enviar", { p_chave: NV.modoInq, p_conteudo: conteudo }).then(function () {
      NV.pendInq = false; try { localStorage.removeItem("lg_inq_pend_" + NV.modoInq); } catch (e) {}
    }).catch(function () { /* sem internet: tenta de novo ao voltar */ });
  }

  function zerarDados() { var aj = D.ajustes; D = { versao: 1, imoveis: [], contratos: [], pagamentos: [], caixa: [], vistorias: [], chamados: [], avisos: [], pessoas: [], solicitacoes: [], ajustes: aj }; aj.proxRecibo = 1; if (aj.locadorNome === "Proprietário de exemplo") aj.locadorNome = ""; if (aj.pix.indexOf("exemplo") >= 0) aj.pix = ""; salvar(); }

  // ---------- modal e aviso ----------
  function modal(html) { $("#conteudoModal").innerHTML = html; $("#modal").hidden = false; }
  function fecharModal() { $("#modal").hidden = true; }
  var tt; function toast(t) { var el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, 2600); }
  $("#fecharModal").onclick = fecharModal;
  $("#modal").onclick = function (e) { if (e.target.id === "modal") fecharModal(); };
  $("#btnAjustes").onclick = function () { location.hash = "ajustes"; };
  document.querySelectorAll(".abas button").forEach(function (b) { b.onclick = function () { buscaTxt = ""; location.hash = b.dataset.aba; }; });
  window.addEventListener("hashchange", desenhar);
  window.addEventListener("popstate", function () { var q = new URLSearchParams(location.search); if (q.get("inquilino")) telaPortal(q.get("inquilino")); });

  gerarParcelas();
  var qIni = new URLSearchParams(location.search), linkIni = qIni.get("inquilino") || qIni.get("assinar");
  if (nvOn() && linkIni && !contratoLink(linkIni)) nvIniciarInquilino(linkIni);
  else { salvarLocal(); desenhar(); nvIniciarDono(); }
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(function () {});
})();
