/* Leal Gestão — controle simples de imóveis de aluguel.
   Tudo fica salvo neste aparelho (localStorage). Para o inquilino ver em tempo real
   no celular dele e os avisos saírem sozinhos, liga-se a nuvem (ver LEIAME.md). */
(function () {
  "use strict";
  var CHAVE = "lealgestao_v1";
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
    try { var x = JSON.parse(localStorage.getItem(CHAVE)); if (x && x.imoveis) return x; } catch (e) {}
    return exemplo();
  }
  function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(D)); } catch (e) { toast("Memória do aparelho cheia: apague fotos antigas."); } }

  var MSG_PADRAO = {
    antes: "Olá, {nome}! Tudo bem? 😊\nPassando para lembrar que o aluguel do {imovel} vence no dia {data}, no valor de {valor}.\nPIX: {pix}\nQualquer dúvida, estou à disposição. Obrigado!\n{dono}",
    dia: "Bom dia, {nome}! Hoje, {data}, vence o aluguel do {imovel} ({valor}).\nPIX: {pix}\nSe já pagou, pode desconsiderar. Obrigado!\n{dono}",
    atraso: "Olá, {nome}. Tudo bem?\nNão identificamos ainda o pagamento do aluguel do {imovel}, vencido em {data} ({dias} dias), no valor de {valor}.\nPode me confirmar quando consegue acertar? Se já pagou, me mande o comprovante, por favor.\nPIX: {pix}\n{dono}",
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
    return d;
  }

  // cria as parcelas de cada contrato, do início até o mês que vem
  function gerarParcelas(d) {
    d = d || D;
    d.contratos.forEach(function (c) {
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
  var aba = "inicio", filtroAlug = "atencao", buscaTxt = "";
  function desenhar() {
    aplicarMarca();
    var h = location.hash.replace("#", ""), partes = h.split("/");
    var q = new URLSearchParams(location.search);
    if (q.get("inquilino")) return telaPortal(q.get("inquilino"));
    if (q.get("assinar")) return telaAssinar(q.get("assinar"));
    aba = partes[0] || "inicio";
    document.querySelectorAll(".abas button").forEach(function (b) { b.classList.toggle("ativa", b.dataset.aba === aba || (aba === "imovel" && b.dataset.aba === "imoveis") || (aba === "vistoria" && b.dataset.aba === "vistorias")); });
    var t = { inicio: telaInicio, alugueis: telaAlugueis, imoveis: telaImoveis, imovel: telaImovel, vistorias: telaVistorias, vistoria: telaVistoria, caixa: telaCaixa, ajustes: telaAjustes, pendencias: telaPendencias }[aba] || telaInicio;
    $("#tela").innerHTML = t(partes[1]);
    ligar();
    window.scrollTo(0, 0);
  }

  function aplicarMarca() {
    var a = D.ajustes;
    document.documentElement.style.setProperty("--cor", a.cor);
    document.documentElement.style.setProperty("--cor-clara", clarear(a.cor));
    $("#nomeNegocio").textContent = a.negocio; document.title = a.negocio;
    $("#logo").innerHTML = a.logo ? "<img src='" + a.logo + "' alt=''>" : (a.negocio === "Leal Gestão" ? LOGO : esc(a.negocio.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase()));
    var m = document.querySelector("meta[name=theme-color]"); if (m) m.content = a.cor;
  }
  var LOGO = "<svg viewBox='0 0 64 64' style='width:100%;height:100%'><rect width='64' height='64' rx='14' fill='#0f2a4a'/><path d='M14 27 32 14l18 13' fill='none' stroke='#c9a45c' stroke-width='3.6' stroke-linecap='round' stroke-linejoin='round'/><text x='32' y='49' text-anchor='middle' font-family='Georgia,serif' font-size='22' font-weight='700' fill='#fff'>LG</text></svg>";
  function clarear(hex) { var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; function f(x) { return Math.round(x + (255 - x) * 0.88); } return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")"; }

  function cartaoPagamento(p, mostrarImovel) {
    var c = contrato(p.contratoId), im = imovel(c.imovelId), s = situacao(p), av = ultimoAviso(p.id);
    var acoes = "";
    if (!p.pagoEm) {
      acoes = "<div class='acoes'><button class='btn zap' data-aviso='" + p.id + "'>" + (s.cls === "atraso" ? "Cobrar" : "Avisar") + "</button>" +
        "<button class='btn pri' data-pagar='" + p.id + "'>Recebi</button></div>";
    } else acoes = "<div class='acoes'><button class='btn' data-recibo='" + p.id + "'>Recibo</button><button class='btn leve' data-desfazer='" + p.id + "' title='Desfazer'>↺</button></div>";
    return "<div class='linha'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + (mostrarImovel !== false ? esc(im.nome) + " · " : "") + mesNome(p.ref) + " · " + reais(p.valor) +
      (av && !p.pagoEm ? " · avisado " + br(av.data).slice(0, 5) : "") + "</span></div><span class='selo " + s.cls + "'>" + s.txt + "</span>" + acoes + "</div>";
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
    var chamados = D.chamados.filter(function (x) { return x.status === "aberto"; });
    var pend = [];
    D.vistorias.forEach(function (v) { v.itens.forEach(function (it) { if (!it.resolvido) pend.push({ v: v, it: it }); }); });
    var saud = HOJE.getHours ? (new Date().getHours() < 12 ? "Bom dia" : new Date().getHours() < 18 ? "Boa tarde" : "Boa noite") : "Olá";

    var h = (D.exemplo ? "<div class='nota'>Estes são <b>dados de exemplo</b> para você conhecer o app. Quando quiser começar de verdade, vá em Ajustes › Começar do zero.</div>" : "") +
      "<h1>" + saud + "!</h1><p class='sub'>Hoje é " + HOJE.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) + ".</p>" +
      "<div class='numeros'><div class='num'><small>A receber no mês</small><b>" + reais(previsto) + "</b></div><div class='num v'><small>Já recebido</small><b>" + reais(recebido) + "</b></div>" +
      "<div class='num r'><small>Em atraso (" + atras.length + ")</small><b>" + reais(emAtraso) + "</b></div><div class='num'><small>Imóveis alugados</small><b>" + ocupados + " de " + D.imoveis.length + "</b></div></div>";

    h += "<h2>Precisa da sua atenção</h2>";
    h += lista.length ? "<div class='lista'>" + lista.map(function (p) { return cartaoPagamento(p); }).join("") + "</div>" : "<div class='vazio'>Nenhum aluguel vencendo nos próximos " + D.ajustes.diasAntes + " dias. Tudo em dia. ✔</div>";
    var outros = [];
    if (renov.length) outros.push(["Contratos para renovar", renov.length, "vence"]);
    if (semAss.filter(function (c) { return renov.indexOf(c) < 0; }).length) outros.push(["Contratos sem assinatura", semAss.filter(function (c) { return renov.indexOf(c) < 0; }).length, "vence"]);
    if (chamados.length) outros.push(["Pedidos dos inquilinos", chamados.length, "azul"]);
    if (pend.length) outros.push(["Manutenções pendentes", pend.length, "vence"]);
    if (outros.length) h += "<h2>Outras pendências</h2><div class='lista'>" + outros.map(function (o) { return "<a class='linha' href='#pendencias'><div class='info'><b>" + o[0] + "</b></div><span class='selo " + o[2] + "'>" + o[1] + "</span><span class='seta'>›</span></a>"; }).join("") + "</div>";
    return h;
  }

  function telaPendencias() {
    var renov = D.contratos.filter(function (c) { return c.ativo && dif(data(c.fim), HOJE) <= 60; });
    var semAss = D.contratos.filter(function (c) { return c.ativo && c.assinatura !== "assinado" && renov.indexOf(c) < 0; });
    var chamados = D.chamados.filter(function (x) { return x.status === "aberto"; });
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
    return "<div class='linha-topo'><h1>Imóveis (" + D.imoveis.length + ")</h1><button class='btn pri' data-novoimovel>+ Imóvel</button></div>" +
      "<input class='busca' id='busca' placeholder='Buscar por endereço, bairro ou inquilino' value='" + esc(buscaTxt) + "'><div class='lista'>" +
      lista.map(function (im) {
        var c = contratoDo(im.id), atr = c && D.pagamentos.some(function (p) { return p.contratoId === c.id && !p.pagoEm && data(p.venc) < HOJE; });
        var selo = !c ? "<span class='selo futuro'>Vago</span>" : atr ? "<span class='selo atraso'>Aluguel atrasado</span>" : "<span class='selo pago'>Em dia</span>";
        return "<a class='linha' href='#imovel/" + im.id + "'><div class='info'><b>" + esc(im.nome) + "</b><span>" + esc(im.tipo) + " · " + esc(im.bairro) + (c ? " · " + esc(c.inquilino) + " · " + reais(c.valor) : "") + "</span></div>" + selo + "<span class='seta'>›</span></a>";
      }).join("") + "</div>";
  }

  function telaImovel(iid) {
    var im = imovel(iid); if (!im) return "<div class='vazio'>Imóvel não encontrado.</div>";
    var c = contratoDo(iid), h = "<button class='voltar' onclick='history.back()'>‹ Voltar</button><h1>" + esc(im.nome) + "</h1><p class='sub'>" + esc(im.tipo) + " · " + esc(im.bairro) + "</p>";
    if (c) {
      var ass = { assinado: "<span class='selo pago'>Assinado " + br(c.assinadoEm) + "</span>", aguardando: "<span class='selo vence'>Aguardando assinatura</span>", nao: "<span class='selo futuro'>Não enviado</span>" }[c.assinatura] || "";
      h += "<div class='cartao'><div class='item'><div class='info'><b>" + esc(c.inquilino) + "</b><span>" + esc(c.telefone) + "</span></div>" + ass + "</div>" +
        "<table class='tabela' style='margin-top:8px'><tr><td>Aluguel</td><td>" + reais(c.valor) + "</td></tr><tr><td>Vence todo dia</td><td>" + c.diaVenc + "</td></tr><tr><td>Contrato</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr></table>" +
        "<div class='botoes'><a class='btn' href='?inquilino=" + c.id + "' target='_blank'>Ver como o inquilino vê</a><button class='btn zap' data-linkinq='" + c.id + "'>Mandar acesso ao inquilino</button><button class='btn' data-renovar='" + c.id + "'>Renovar</button><button class='btn' data-editarcontrato='" + c.id + "'>Editar</button><button class='btn perigo' data-encerrar='" + c.id + "'>Encerrar contrato</button></div></div>";
      h += "<h2>Pagamentos</h2>" + D.pagamentos.filter(function (p) { return p.contratoId === c.id && dif(data(p.venc), HOJE) <= 40; }).sort(function (a, b) { return a.venc < b.venc ? 1 : -1; }).slice(0, 6).map(function (p) { return "<div class='lista'>" + cartaoPagamento(p, false) + "</div>"; }).join("").replace(/<\/div><div class='lista'>/g, "");
    } else h += "<div class='vazio'>Imóvel vago.<div class='botoes' style='justify-content:center'><button class='btn pri' data-novocontrato='" + iid + "'>Cadastrar inquilino e contrato</button></div></div>";
    var vs = D.vistorias.filter(function (v) { return v.imovelId === iid; });
    h += "<h2>Vistorias</h2>" + (vs.length ? "<div class='lista'>" + vs.map(cartaoVistoria).join("") + "</div>" : "") + "<button class='btn' data-novavistoria='" + iid + "'>+ Nova vistoria</button>";
    var gastos = D.caixa.filter(function (x) { return x.imovelId === iid; });
    var tot = gastos.reduce(function (s, x) { return s + (x.tipo === "saida" ? -x.valor : x.valor); }, 0);
    h += "<h2>Despesas deste imóvel</h2>" + (gastos.length ? "<div class='cartao'><table class='tabela'>" + gastos.map(function (x) { return "<tr><td>" + br(x.data) + " · " + esc(x.descricao) + "</td><td class='" + (x.tipo === "saida" ? "menos" : "mais") + "'>" + (x.tipo === "saida" ? "− " : "+ ") + reais(x.valor) + "</td></tr>"; }).join("") + "<tr><td><b>Total</b></td><td><b>" + (tot < 0 ? "− " : "") + reais(Math.abs(tot)) + "</b></td></tr></table></div>" : "<p class='sub'>Nenhuma despesa lançada.</p>") +
      "<div class='botoes'><button class='btn' data-lancar='" + iid + "'>+ Lançar despesa</button><button class='btn' data-editarimovel='" + iid + "'>Editar imóvel</button></div>";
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
    return "<div class='linha-topo'><h1>Caixa</h1><button class='btn pri' data-lancar>+ Lançar</button></div><p class='sub'>Entradas e saídas. Os aluguéis recebidos entram sozinhos.</p>" +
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
      "<h2>Avisos automáticos</h2><div class='cartao'><label>Avisar quantos dias antes de vencer</label><input type='number' id='aDias' min='1' max='15' value='" + a.diasAntes + "'>" +
      "<label class='check'><input type='checkbox' id='aDia' " + (a.avisoNoDia ? "checked" : "") + "> Avisar também no dia do vencimento</label>" +
      "<label>Cobrar depois de vencido (dias, separados por vírgula)</label><input id='aDepois' value='" + a.diasDepois.join(", ") + "'>" +
      "<label>Mensagem antes de vencer</label><textarea id='mAntes'>" + esc(a.msgs.antes) + "</textarea><label>Mensagem no dia</label><textarea id='mDia'>" + esc(a.msgs.dia) + "</textarea>" +
      "<label>Mensagem de atraso</label><textarea id='mAtraso'>" + esc(a.msgs.atraso) + "</textarea><label>Mensagem de renovação</label><textarea id='mRenovar'>" + esc(a.msgs.renovar) + "</textarea>" +
      "<p class='sub'>Use {nome}, {imovel}, {data}, {valor}, {dias}, {pix} e {dono}: o app troca pelos dados de cada inquilino.</p></div>" +
      "<button class='btn pri grande' data-salvarajustes>Salvar</button>" +
      "<h2>Ajuda</h2><div class='cartao'><a class='btn' href='manual.html' target='_blank'>Abrir o manual de uso</a></div>" +
      "<h2>Seus dados</h2><div class='cartao'><p class='sub'>Os dados ficam guardados neste aparelho. Faça uma cópia de vez em quando.</p><div class='botoes'><button class='btn' data-copia>Baixar cópia de segurança</button><label class='btn' style='margin:0'>Restaurar cópia<input type='file' id='restaurar' accept='.json' hidden></label>" +
      "<button class='btn perigo' data-zerar>Começar do zero</button></div></div>";
  }

  // ---------- portal do inquilino ----------
  function telaPortal(cid) {
    document.body.classList.add("portal"); $("#abas").hidden = true; $("#btnAjustes").hidden = true;
    var c = contrato(cid);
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
    h += "<h2>Meus pagamentos</h2>" + ps.slice(0, 8).map(function (p) { var s = situacao(p); return "<div class='cartao item'><div class='info'><b>" + mesNome(p.ref) + "</b><span>" + reais(p.valor) + "</span></div><span class='selo " + s.cls + "'>" + s.txt + "</span></div>"; }).join("");
    h += "<h2>Meu contrato</h2><div class='cartao'><table class='tabela'><tr><td>Vigência</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr><tr><td>Vencimento</td><td>todo dia " + c.diaVenc + "</td></tr><tr><td>Assinatura</td><td>" + (c.assinatura === "assinado" ? "Assinado em " + br(c.assinadoEm) : "<a href='?assinar=" + c.id + "'>Assinar agora</a>") + "</td></tr></table></div>";
    h += "<h2>Vistoria e manutenções</h2>" + (vs.length ? vs.map(function (v) { return "<div class='cartao'><b>" + esc(v.tipo) + " · " + br(v.data) + "</b>" + v.itens.map(function (it) { return "<div class='item' style='margin-top:8px'><div class='info'><span>" + esc(it.comodo) + ": " + esc(it.problema) + "</span></div><span class='selo " + (it.resolvido ? "pago'>Resolvido" : "vence'>Em andamento") + "</span></div>"; }).join("") + "</div>"; }).join("") : "<p class='sub'>Nenhuma vistoria registrada.</p>");
    var meus = D.chamados.filter(function (x) { return x.contratoId === c.id; });
    h += "<h2>Pedir um conserto</h2><div class='cartao'>" + meus.map(function (x) { return "<div class='item'><div class='info'><span>" + br(x.data) + " · " + esc(x.texto) + "</span></div><span class='selo " + (x.status === "aberto" ? "vence'>Recebido" : "pago'>Resolvido") + "</span></div>"; }).join("") +
      "<label>O que precisa de conserto?</label><textarea id='txtChamado' placeholder='Ex.: a torneira da cozinha está pingando'></textarea><div class='botoes'><button class='btn pri' data-enviarchamado='" + c.id + "'>Enviar pedido</button></div></div>";
    $("#tela").innerHTML = h; ligar();
  }

  // ---------- assinatura eletrônica ----------
  function telaAssinar(cid) {
    $("#abas").hidden = true; $("#btnAjustes").hidden = true;
    var c = contrato(cid); if (!c) { $("#tela").innerHTML = "<div class='vazio'>Link inválido.</div>"; return; }
    var im = imovel(c.imovelId);
    $("#subtitulo").textContent = "Assinatura do contrato";
    if (c.assinatura === "assinado") { $("#tela").innerHTML = "<div class='portal-topo'><small>Contrato</small><b>Assinado ✔</b><small>em " + br(c.assinadoEm) + " por " + esc(c.assinadoPor || c.inquilino) + "</small></div><a class='btn' href='?inquilino=" + c.id + "'>Ir para a área do inquilino</a>"; return; }
    $("#tela").innerHTML = "<h1>Contrato de locação</h1><p class='sub'>Confira e assine pelo celular.</p><div class='cartao'><table class='tabela'><tr><td>Imóvel</td><td>" + esc(im.nome) + "</td></tr><tr><td>Locatário</td><td>" + esc(c.inquilino) + "</td></tr><tr><td>Aluguel</td><td>" + reais(c.valor) + "</td></tr><tr><td>Vencimento</td><td>todo dia " + c.diaVenc + "</td></tr><tr><td>Vigência</td><td>" + br(c.inicio) + " a " + br(c.fim) + "</td></tr></table></div>" +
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
      c.assinatura = "assinado"; c.assinadoEm = iso(new Date()); c.assinadoPor = $("#assNome").value; c.cpf = $("#assCpf").value;
      c.assinaturaImg = cv.toDataURL("image/png"); c.assinaturaRegistro = new Date().toLocaleString("pt-BR") + " · " + navigator.userAgent.slice(0, 80);
      salvar(); telaAssinar(cid); toast("Contrato assinado. Obrigado!");
    };
  }

  // ---------- formulários ----------
  function formImovel(iid) {
    var im = iid ? imovel(iid) : { nome: "", tipo: "Casa", bairro: "", obs: "" };
    modal("<h1>" + (iid ? "Editar imóvel" : "Novo imóvel") + "</h1><label>Endereço / nome</label><input id='fNome' value='" + esc(im.nome) + "' placeholder='Ex.: Casa Rua Goiás, 45'>" +
      "<div class='duas'><div><label>Tipo</label><select id='fTipo'>" + ["Casa", "Apartamento", "Kitnet", "Comercial", "Lote", "Rural"].map(function (t) { return "<option" + (t === im.tipo ? " selected" : "") + ">" + t + "</option>"; }).join("") + "</select></div><div><label>Bairro</label><input id='fBairro' value='" + esc(im.bairro) + "'></div></div>" +
      "<label>Observações</label><textarea id='fObs'>" + esc(im.obs) + "</textarea><div class='botoes'><button class='btn pri grande' id='okImovel'>Salvar</button></div>" + (iid ? "<div class='botoes'><button class='btn perigo' id='apagaImovel'>Apagar imóvel</button></div>" : ""));
    $("#okImovel").onclick = function () {
      if (!$("#fNome").value.trim()) return toast("Escreva o endereço.");
      var novo = !iid; if (novo) { im.id = id(); D.imoveis.push(im); }
      im.nome = $("#fNome").value.trim(); im.tipo = $("#fTipo").value; im.bairro = $("#fBairro").value.trim(); im.obs = $("#fObs").value;
      salvar(); fecharModal(); if (novo) location.hash = "imovel/" + im.id; else desenhar();
    };
    if (iid) $("#apagaImovel").onclick = function () { if (!confirm("Apagar este imóvel e tudo dele?")) return; D.imoveis = D.imoveis.filter(function (x) { return x.id !== iid; }); var cs = D.contratos.filter(function (c) { return c.imovelId === iid; }).map(function (c) { return c.id; }); D.contratos = D.contratos.filter(function (c) { return c.imovelId !== iid; }); D.pagamentos = D.pagamentos.filter(function (p) { return cs.indexOf(p.contratoId) < 0; }); D.vistorias = D.vistorias.filter(function (v) { return v.imovelId !== iid; }); salvar(); fecharModal(); location.hash = "imoveis"; };
  }

  function formContrato(iid, cid) {
    var c = cid ? contrato(cid) : { inquilino: "", telefone: "", cpf: "", valor: "", diaVenc: 10, inicio: iso(HOJE), fim: iso(new Date(HOJE.getFullYear() + 1, HOJE.getMonth(), HOJE.getDate())) };
    modal("<h1>" + (cid ? "Editar contrato" : "Novo inquilino") + "</h1><label>Nome do inquilino</label><input id='cNome' value='" + esc(c.inquilino) + "'>" +
      "<div class='duas'><div><label>WhatsApp (com DDD)</label><input id='cTel' inputmode='tel' value='" + esc(c.telefone) + "'></div><div><label>CPF</label><input id='cCpf' inputmode='numeric' value='" + esc(c.cpf) + "'></div></div>" +
      "<div class='duas'><div><label>Valor do aluguel</label><input id='cValor' inputmode='decimal' value='" + c.valor + "'></div><div><label>Vence todo dia</label><input id='cDia' type='number' min='1' max='31' value='" + c.diaVenc + "'></div></div>" +
      "<div class='duas'><div><label>Início</label><input id='cIni' type='date' value='" + c.inicio + "'></div><div><label>Fim</label><input id='cFim' type='date' value='" + c.fim + "'></div></div>" +
      "<div class='botoes'><button class='btn pri grande' id='okContrato'>Salvar</button></div>");
    $("#okContrato").onclick = function () {
      var v = parseFloat(String($("#cValor").value).replace(/\./g, "").replace(",", "."));
      if (!$("#cNome").value.trim() || !v) return toast("Preencha nome e valor.");
      if (!cid) { c.id = id(); c.imovelId = iid; c.ativo = true; c.assinatura = "nao"; c.assinadoEm = ""; D.contratos.push(c); }
      c.inquilino = $("#cNome").value.trim(); c.telefone = $("#cTel").value; c.cpf = $("#cCpf").value; c.valor = v; c.diaVenc = +$("#cDia").value || 10; c.inicio = $("#cIni").value; c.fim = $("#cFim").value;
      D.pagamentos.forEach(function (p) { if (p.contratoId === c.id && !p.pagoEm) { p.valor = c.valor; var dv = data(p.venc); p.venc = iso(vencDoMes(dv.getFullYear(), dv.getMonth(), c.diaVenc)); } });
      gerarParcelas(); salvar(); fecharModal(); desenhar(); toast("Contrato salvo.");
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
    var texto = D.ajustes.msgs.renovar.replace(/{nome}/g, c.inquilino.split(" ")[0]).replace(/{imovel}/g, im.nome).replace(/{fim}/g, br(c.fim)).replace(/{link}/g, linkBase() + "?assinar=" + c.id).replace(/{dono}/g, D.ajustes.dono);
    modal("<h1>Mandar para assinar</h1><div class='mensagem'>" + esc(texto) + "</div><div class='botoes'><a class='btn zap grande' target='_blank' rel='noopener' href='" + linkZap(c.telefone, texto) + "'>Enviar pelo WhatsApp</a><a class='btn grande' href='?assinar=" + c.id + "' target='_blank'>Ver a tela de assinatura</a></div>");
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
  function formLancar(iid) {
    modal("<h1>Lançar no caixa</h1><div class='filtros'><button class='on' data-t='saida'>Saída (despesa)</button><button data-t='entrada'>Entrada</button></div>" +
      "<label>Imóvel</label><select id='lIm'><option value=''>Geral (sem imóvel)</option>" + D.imoveis.map(function (im) { return "<option value='" + im.id + "'" + (im.id === iid ? " selected" : "") + ">" + esc(im.nome) + "</option>"; }).join("") + "</select>" +
      "<div class='duas'><div><label>Tipo</label><select id='lCat'>" + ["Manutenção", "IPTU", "Condomínio", "Água e luz (vago)", "Material", "Mão de obra", "Taxas e impostos", "Outros"].map(function (x) { return "<option>" + x + "</option>"; }).join("") + "</select></div><div><label>Valor</label><input id='lValor' inputmode='decimal'></div></div>" +
      "<label>Descrição</label><input id='lDesc' placeholder='Ex.: troca do chuveiro'><label>Data</label><input type='date' id='lData' value='" + iso(HOJE) + "'><div class='botoes'><button class='btn pri grande' id='okLanc'>Salvar</button></div>");
    var tipo = "saida";
    document.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { tipo = b.dataset.t; document.querySelectorAll("[data-t]").forEach(function (x) { x.classList.toggle("on", x === b); }); }; });
    $("#okLanc").onclick = function () {
      var v = parseFloat(($("#lValor").value || "").replace(/\./g, "").replace(",", "."));
      if (!v) return toast("Coloque o valor.");
      D.caixa.push({ id: id(), tipo: tipo, imovelId: $("#lIm").value, categoria: $("#lCat").value, descricao: $("#lDesc").value || $("#lCat").value, valor: v, data: $("#lData").value });
      salvar(); fecharModal(); desenhar(); toast("Lançado.");
    };
  }
  function recibo(pid) {
    var p = D.pagamentos.filter(function (x) { return x.id === pid; })[0], c = contrato(p.contratoId), im = imovel(c.imovelId);
    modal("<div style='padding:6px'><h1>Recibo de aluguel</h1><p>Recebi de <b>" + esc(c.inquilino) + "</b>" + (c.cpf ? " (CPF " + esc(c.cpf) + ")" : "") + " a quantia de <b>" + reais(p.valorPago || p.valor) + "</b>, referente ao aluguel de <b>" + mesNome(p.ref) + "</b> do imóvel <b>" + esc(im.nome) + "</b>.</p><p>Pago em " + br(p.pagoEm) + ".</p><p style='margin-top:40px'>_____________________________<br>" + esc(D.ajustes.dono) + "<br>" + esc(D.ajustes.negocio) + "</p></div>" +
      "<div class='botoes'><button class='btn pri' onclick='window.print()'>Imprimir / PDF</button><a class='btn zap' target='_blank' rel='noopener' href='" + linkZap(c.telefone, "Olá, " + c.inquilino.split(" ")[0] + "! Recebemos o aluguel de " + mesNome(p.ref) + " (" + reais(p.valorPago || p.valor) + "). Obrigado! " + D.ajustes.dono) + "'>Confirmar pelo WhatsApp</a></div>");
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
      var b = e.target.closest("button,[data-novoimovel]"); if (!b) return; var d = b.dataset;
      if (d.filtro) { filtroAlug = d.filtro; desenhar(); }
      else if (d.pagar) { var p = D.pagamentos.filter(function (x) { return x.id === d.pagar; })[0]; p.pagoEm = iso(HOJE); p.valorPago = p.valor; salvar(); desenhar(); toast("Recebimento registrado. ✔"); }
      else if (d.desfazer) { var q = D.pagamentos.filter(function (x) { return x.id === d.desfazer; })[0]; q.pagoEm = ""; q.valorPago = 0; salvar(); desenhar(); }
      else if (d.aviso) abrirAviso(d.aviso);
      else if (d.recibo) recibo(d.recibo);
      else if ("novoimovel" in d) formImovel();
      else if (d.editarimovel) formImovel(d.editarimovel);
      else if (d.novocontrato) formContrato(d.novocontrato);
      else if (d.editarcontrato) formContrato(null, d.editarcontrato);
      else if (d.renovar) formRenovar(d.renovar);
      else if (d.assinatura) mandarAssinatura(d.assinatura);
      else if (d.encerrar) { if (confirm("Encerrar o contrato? O imóvel fica vago e o histórico continua guardado.")) { contrato(d.encerrar).ativo = false; salvar(); desenhar(); } }
      else if (d.linkinq) { var c = contrato(d.linkinq), txt = "Olá, " + c.inquilino.split(" ")[0] + "! Por este link você acompanha seus aluguéis, a vistoria e pode pedir consertos: " + linkBase() + "?inquilino=" + c.id; window.open(linkZap(c.telefone, txt), "_blank"); }
      else if ("novavistoria" in d) formVistoria(d.novavistoria);
      else if (d.novoitem) formItem(d.novoitem);
      else if (d.resolver) { var r = d.resolver.split("|"); formResolver(r[0], r[1]); }
      else if (d.apagaritem) { var a = d.apagaritem.split("|"), v = D.vistorias.filter(function (x) { return x.id === a[0]; })[0]; if (confirm("Apagar este item?")) { v.itens = v.itens.filter(function (x) { return x.id !== a[1]; }); salvar(); desenhar(); } }
      else if (d.apagarvistoria) { if (confirm("Apagar a vistoria inteira?")) { D.vistorias = D.vistorias.filter(function (x) { return x.id !== d.apagarvistoria; }); salvar(); history.back(); } }
      else if ("lancar" in d) formLancar(d.lancar);
      else if (d.apagarcaixa) { if (confirm("Apagar este lançamento?")) { D.caixa = D.caixa.filter(function (x) { return x.id !== d.apagarcaixa; }); salvar(); desenhar(); } }
      else if (d.mes) { mesCaixa = d.mes; desenhar(); }
      else if (d.chamado) { D.chamados.filter(function (x) { return x.id === d.chamado; })[0].status = "resolvido"; salvar(); desenhar(); }
      else if (d.enviarchamado) { var tx = $("#txtChamado").value.trim(); if (!tx) return toast("Escreva o que precisa."); D.chamados.push({ id: id(), contratoId: d.enviarchamado, texto: tx, data: iso(HOJE), status: "aberto" }); salvar(); telaPortal(d.enviarchamado); toast("Pedido enviado ao proprietário."); }
      else if ("copiarpix" in d) { navigator.clipboard && navigator.clipboard.writeText(D.ajustes.pix); toast("PIX copiado."); }
      else if ("planilha" in d) planilha();
      else if ("copia" in d) baixar("leal-gestao-copia-" + iso(HOJE) + ".json", JSON.stringify(D), "application/json");
      else if ("zerar" in d) { if (confirm("Apagar tudo e começar do zero? (Baixe uma cópia antes, se quiser guardar.)")) { var aj = D.ajustes; D = { versao: 1, imoveis: [], contratos: [], pagamentos: [], caixa: [], vistorias: [], chamados: [], avisos: [], ajustes: aj }; if (aj.pix.indexOf("exemplo") >= 0) aj.pix = ""; salvar(); location.hash = "imoveis"; desenhar(); } }
      else if ("salvarajustes" in d) salvarAjustes();
    };
    var rs = $("#restaurar"); if (rs) rs.onchange = function (e) { var f = e.target.files[0], r = new FileReader(); r.onload = function () { try { var x = JSON.parse(r.result); if (!x.imoveis) throw 0; D = x; salvar(); toast("Cópia restaurada."); location.hash = "inicio"; desenhar(); } catch (er) { toast("Arquivo inválido."); } }; r.readAsText(f); };
    var lg = $("#aLogo"); if (lg) lg.onchange = function (e) { reduzir(e.target.files[0], function (u) { D.ajustes.logo = u; salvar(); aplicarMarca(); toast("Logo colocada."); }); };
  }
  function salvarAjustes() {
    var a = D.ajustes;
    a.negocio = $("#aNegocio").value.trim() || "Leal Gestão"; a.dono = $("#aDono").value.trim(); a.cor = $("#aCor").value; a.pix = $("#aPix").value.trim(); a.telefone = $("#aTel").value.trim();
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

  // ---------- modal e aviso ----------
  function modal(html) { $("#conteudoModal").innerHTML = html; $("#modal").hidden = false; }
  function fecharModal() { $("#modal").hidden = true; }
  var tt; function toast(t) { var el = $("#toast"); el.textContent = t; el.hidden = false; clearTimeout(tt); tt = setTimeout(function () { el.hidden = true; }, 2600); }
  $("#fecharModal").onclick = fecharModal;
  $("#modal").onclick = function (e) { if (e.target.id === "modal") fecharModal(); };
  $("#btnAjustes").onclick = function () { location.hash = "ajustes"; };
  document.querySelectorAll(".abas button").forEach(function (b) { b.onclick = function () { buscaTxt = ""; location.hash = b.dataset.aba; }; });
  window.addEventListener("hashchange", desenhar);

  gerarParcelas(); salvar(); desenhar();
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(function () {});
})();
