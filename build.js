// Converte o V2.dc.html (formato do canvas) em um index.html estático.
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/src/V2.dc.html', 'utf8');

const helmet = src.match(/<helmet>([\s\S]*?)<\/helmet>/)[1];
let body = src.match(/<\/helmet>([\s\S]*?)<\/x-dc>/)[1];
const logic = src.match(/class Component extends DCLogic \{([\s\S]*?)\n\}\n<\/script>/)[1];

// Executa a lógica do componente para obter as listas de dados.
class DCLogic { constructor(p) { this.props = p || {}; } setState() {} }
const Component = new Function('DCLogic', 'return class Component extends DCLogic {' + logic + '\n}')(DCLogic);
const comp = new Component({});
const vals = comp.renderVals();

// Listas (sc-for)
body = body.replace(/<sc-for list="\{\{(\w+)\}\}" as="(\w+)"[^>]*>([\s\S]*?)<\/sc-for>/g, (m, list, as, tpl) =>
  vals[list].map((item) => tpl.replace(new RegExp('\\{\\{' + as + '\\.(\\w+)\\}\\}', 'g'), (_, k) => item[k])).join(''));

// Etapas do briefing (pílulas e passos)
['p1', 'p2', 'p3'].forEach((k, i) => {
  body = body.replace(`<span style="{{${k}}}">`, `<span data-pill="${i + 1}" style="${vals[k]}">`);
});
['s1', 's2', 's3'].forEach((k, i) => {
  body = body.replace(`style="display: {{${k}}};`, `data-step="${i + 1}" style="display: ${vals[k]};`);
});

// Blocos condicionais
body = body.replace(/<sc-if value="\{\{bSent\}\}"[^>]*>([\s\S]*?)<\/sc-if>/, (m, c) => c.replace('<div ', '<div id="bOk" hidden '));
body = body.replace(/<sc-if value="\{\{vSent\}\}"[^>]*>([\s\S]*?)<\/sc-if>/, (m, c) => c.replace('<div ', '<div id="vOk" hidden '));
body = body.replace(/<sc-if value="\{\{(bErr|vErr)\}\}"[^>]*><p role="alert"([^>]*)>\{\{\w+\}\}<\/p><\/sc-if>/g,
  (m, k, attrs) => `<p role="alert" id="${k}" hidden${attrs}></p>`);
body = body.replace(/<sc-if value="\{\{(bOpen|vOpen)\}\}"[^>]*>([\s\S]*?)<\/sc-if>/g, (m, k, c) => c);

// Eventos
body = body.replace('<form onSubmit="{{sendBriefing}}" onInput="{{clearB}}"', '<form id="fBriefing" novalidate');
body = body.replace('<form onSubmit="{{sendVisit}}" onInput="{{clearV}}"', '<form id="fVisit" novalidate');
body = body.replace(/onClick="\{\{(\w+)\}\}"/g, 'data-act="$1"');

const left = body.match(/\{\{[^}]*\}\}|<sc-|on[A-Z]\w+="/g);
if (left) { console.error('Sobrou template:', left); process.exit(1); }

// Pontos da casa e o desenho, copiados da lógica original.
const dotsCode = logic.slice(logic.indexOf('\ninitDots()'), logic.indexOf('\nrenderVals()'))
  .replace('\ndrawDots(', ',\ndrawDots(').replace('\nmakePoints(', ',\nmakePoints(');

const pillStyle = (step, n) => "font-family: 'JetBrains Mono', monospace; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; padding: 12px 14px; border: 1px solid " + (step === n ? '#F2B544; color: #F2B544; background: #211D10' : (step > n ? '#3A4E6A; color: #C9D2DE' : '#1C2C44; color: #5D7290'));

const script = `<script>
(function () {
  var dots = {${dotsCode}};
  dots.tries = 0; dots.pts = dots.makePoints(); dots.initDots();

  var pill = ${pillStyle.toString()};
  var fb = document.getElementById('fBriefing');
  var bErr = document.getElementById('bErr');
  function go(n) {
    fb.querySelectorAll('[data-step]').forEach(function (el) { el.style.display = +el.dataset.step === n ? 'flex' : 'none'; });
    document.querySelectorAll('[data-pill]').forEach(function (el) { el.setAttribute('style', pill(n, +el.dataset.pill)); });
    document.getElementById('briefing') && document.getElementById('briefing').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function err(el, msg) { el.textContent = msg || ''; el.hidden = !msg; }
  fb.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'next1') {
      if (!fb.elements.nome.value.trim() || !fb.elements.telefone.value.trim()) { err(bErr, 'Preencha nome e telefone para continuar.'); return; }
      err(bErr); go(2);
    } else if (a === 'back1') go(1); else if (a === 'next2') go(3); else if (a === 'back2') go(2);
  });
  fb.addEventListener('input', function () { err(bErr); });
  fb.addEventListener('submit', function (e) {
    e.preventDefault(); fb.hidden = true; document.getElementById('bOk').hidden = false;
  });

  var fv = document.getElementById('fVisit');
  var vErr = document.getElementById('vErr');
  fv.addEventListener('input', function () { err(vErr); });
  fv.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!fv.elements.vnome.value.trim() || !fv.elements.vwhats.value.trim()) { err(vErr, 'Informe seu nome e WhatsApp.'); return; }
    fv.hidden = true; document.getElementById('vOk').hidden = false;
  });
})();
</script>`;

const title = 'Kore Automação Residencial';
const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="Automação residencial feita com projeto: iluminação, clima, cortinas, segurança e som, integrados e funcionando juntos. Agende uma visita técnica.">
<meta name="theme-color" content="#0E1A2B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${helmet.trim()}
<style>[hidden]{display:none!important}html{scroll-behavior:smooth}</style>
</head>
<body>
${body.trim()}
${script}
</body>
</html>
`;
fs.mkdirSync(__dirname + '/public', { recursive: true });
fs.writeFileSync(__dirname + '/public/index.html', html);
console.log('ok', html.length);
