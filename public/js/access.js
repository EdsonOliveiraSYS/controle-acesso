// FUNÇÕES DE CADASTRO E LISTA DE MOTORISTAS
// ============================================================
async function carregarTodosMotoristas() {
  try {
    let query = supa.from('motoristas').select('*').order('nome');
    const clienteId = getClienteId();
    if (clienteId) query = query.eq('portaria_id', clienteId);
    const unidadeId = getUnidadeAtivaId();
    if (!isAdministrador() && unidadeId) query = query.eq('unidade_id', unidadeId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    allMotoristas = data || [];
    currentPage = 0;
    hasMoreData = true;
    return allMotoristas;
  } catch (e) { return []; }
}

// Template único do card de motorista
function driverCardHTML(m) {
  const nomeSeguro = Utils.escapeHtml(m.nome);
  const placaSeguro = Utils.escapeHtml(m.placa || 'Sem placa');
  const empresaSeguro = Utils.escapeHtml(m.empresa || 'Sem empresa');
  const nomeQR = (m.nome || '').replace(/'/g, "\\'").replace(/</g, '');
  const placaQR = (m.placa || '').replace(/'/g, "\\'").replace(/</g, '');
  const empresaQR = (m.empresa || '').replace(/'/g, "\\'").replace(/</g, '');
  const whatsQR = (m.whatsapp || '').replace(/'/g, "\\'").replace(/</g, '');
  const fotoUrl = Utils.safeImageUrl(m.foto_url);
  return `
    <div class="driver-item" onclick="openDetail('${m.id}')">
      <div class="avatar">${fotoUrl ? `<img class="detail-photo" src="${fotoUrl}" alt="">` : Utils.escapeHtml(Utils.initials(m.nome))}</div>
      <div class="driver-info">
        <div class="driver-name">${nomeSeguro}</div>
        <div class="driver-sub">${placaSeguro} · ${empresaSeguro}</div>
      </div>
      <span class="badge ${m.status === 'autorizado' ? 'badge-green' : m.status === 'bloqueado' ? 'badge-red' : 'badge-amber'}">${Utils.escapeHtml(m.status)}</span>
      <button class="icon-btn" onclick="event.stopPropagation();showQRFor('${m.id}','${nomeQR}','${placaQR}','${empresaQR}','${whatsQR}')" title="Ver QR Code">
        <svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="7" y="7" width="3" height="3"/><rect x="14" y="7" width="3" height="3"/><rect x="7" y="14" width="3" height="3"/><path d="M14 14h3v3"/></svg>
      </button>
    </div>
  `;
}

function filtrarMotoristas() {
  const busca = (document.getElementById('busca').value || '').toLowerCase();
  return allMotoristas.filter(m => m.nome.toLowerCase().includes(busca) || (m.placa||'').toLowerCase().includes(busca) || (m.empresa||'').toLowerCase().includes(busca));
}

function renderLista() {
  const div = document.getElementById('listaMotoristas');
  let filtrados = filtrarMotoristas();
  const total = allMotoristas.length;
  const aut = allMotoristas.filter(x => x.status === 'autorizado').length;
  const bloq = allMotoristas.filter(x => x.status === 'bloqueado').length;
  
  document.getElementById('statsRow').innerHTML = `
    <div class="stat"><div class="stat-num">${total}</div><div class="stat-label">Total</div></div>
    <div class="stat"><div class="stat-num" style="color:var(--green)">${aut}</div><div class="stat-label">Ativos</div></div>
    <div class="stat"><div class="stat-num" style="color:var(--red)">${bloq}</div><div class="stat-label">Bloqueados</div></div>
  `;
  
  if (!filtrados.length) {
    div.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="23" y1="11" x2="17" y2="11"/></svg><p>${document.getElementById('busca').value ? 'Nenhum motorista encontrado' : 'Nenhum motorista cadastrado'}</p></div>`;
    return;
  }
  
  const start = 0;
  const end = Math.min(PAGE_SIZE, filtrados.length);
  const paginados = filtrados.slice(start, end);
  hasMoreData = end < filtrados.length;
  currentPage = 1;
  div.innerHTML = paginados.map(driverCardHTML).join('');
  if (hasMoreData) {
    const loadMoreDiv = document.createElement('div');
    loadMoreDiv.id = 'loadMoreIndicator';
    loadMoreDiv.className = 'loading-spinner';
    loadMoreDiv.innerHTML = '<div class="spinner-small"></div> Carregando mais...';
    div.appendChild(loadMoreDiv);
  }
}

const renderListaDebounced = Utils.debounce(renderLista, 250);

function setupInfiniteScroll() {
  const trigger = document.getElementById('scrollTrigger');
  if (!trigger) return;
  const newTrigger = trigger.cloneNode(true);
  trigger.parentNode.replaceChild(newTrigger, trigger);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && hasMoreData && !isLoadingMore) carregarMais();
    });
  }, { root: document.querySelector('.pages'), rootMargin: '0px 0px 100px 0px' });
  observer.observe(newTrigger);
}

async function carregarMais() {
  if (isLoadingMore || !hasMoreData) return;
  isLoadingMore = true;
  const filtrados = filtrarMotoristas();
  const start = currentPage * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, filtrados.length);
  if (start >= filtrados.length) { hasMoreData = false; isLoadingMore = false; return; }
  const mais = filtrados.slice(start, end);
  currentPage++;
  hasMoreData = end < filtrados.length;
  const div = document.getElementById('listaMotoristas');
  const loadIndicator = document.getElementById('loadMoreIndicator');
  if (loadIndicator) loadIndicator.remove();
  const wrapper = document.createElement('div');
  wrapper.innerHTML = mais.map(driverCardHTML).join('');
  while (wrapper.firstChild) div.appendChild(wrapper.firstChild);
  if (hasMoreData) {
    const loadMoreDiv = document.createElement('div');
    loadMoreDiv.id = 'loadMoreIndicator';
    loadMoreDiv.className = 'loading-spinner';
    loadMoreDiv.innerHTML = '<div class="spinner-small"></div> Carregando mais...';
    div.appendChild(loadMoreDiv);
  }
  isLoadingMore = false;
}

// ============================================================
// FUNÇÕES DE QR CODE E MODAIS
// ============================================================
function showQRFor(id, nome, placa, empresa, whatsapp) {
  if (!nome) {
    const m = allMotoristas.find(x => x.id === id);
    if (!m) { showToast('Motorista não encontrado'); return; }
    nome = m.nome; placa = m.placa; empresa = m.empresa; whatsapp = m.whatsapp || '';
  }
  qrDriverId = id;
  qrWhatsAtual = (whatsapp || '').replace(/\D/g, '');
  document.getElementById('qrNome').textContent = nome;
  document.getElementById('qrSub').textContent = [placa, empresa].filter(Boolean).join(' · ');
  const qrDiv = document.getElementById('qrCode');
  qrDiv.innerHTML = '';
  try {
    new QRCode(qrDiv, { text: id, width: 280, height: 280, colorDark: '#000', colorLight: '#FFF', correctLevel: QRCode.CorrectLevel.H });
    const canvas = qrDiv.querySelector('canvas');
    if (canvas) {
      const newCanvas = document.createElement('canvas');
      const size = canvas.width;
      newCanvas.width = size + 40;
      newCanvas.height = size + 40;
      const ctx = newCanvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0,0,newCanvas.width,newCanvas.height);
      ctx.drawImage(canvas,20,20);
      qrDiv.innerHTML = '';
      qrDiv.appendChild(newCanvas);
    }
  } catch (e) { qrDiv.innerHTML = '<p style="color:var(--red)">Erro ao gerar QR</p>'; }
  document.getElementById('btnEnviarWhats').style.display = qrWhatsAtual ? 'flex' : 'none';
  document.getElementById('qrModal').classList.add('open');
  document.getElementById('detailModal').classList.remove('open');
}

function closeQR(e) { if (e.target === document.getElementById('qrModal')) document.getElementById('qrModal').classList.remove('open'); }
function closeDetail(e) { if (e.target === document.getElementById('detailModal')) document.getElementById('detailModal').classList.remove('open'); }
function closeEdit(e) { if (e.target === document.getElementById('editModal')) document.getElementById('editModal').classList.remove('open'); }

// ============================================================
// FUNÇÕES DE SCAN QR CODE
// ============================================================
async function startScan() {
  if (isScanning) return;
  if (!Utils.isOnline()) { showToast('Sem conexão com a internet'); return; }
  
  document.getElementById('scanResult').innerHTML = '';
  const scanZone = document.getElementById('scanZone');
  scanZone.classList.add('scan-loading');
  
  try {
    isScanning = true;
    if (!window.ZXing) { showToast('Carregando leitor...'); await loadZxingLibrary(); }
    if (!zxingReader) zxingReader = new ZXing.BrowserMultiFormatReader();
    
    document.getElementById('scanPlaceholder').style.display = 'none';
    document.getElementById('scanCorners').classList.add('visible');
    document.getElementById('scanLine').style.display = 'block';
    document.getElementById('btnStopScan').style.display = 'block';
    const video = document.getElementById('scanVideo');
    video.style.display = 'block';
    
    scanZone.classList.remove('scan-loading');
    
    await zxingReader.decodeFromConstraints({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, advanced: [{ focusMode: 'continuous' }] }
    }, video, (result) => {
      if (result) { if (navigator.vibrate) navigator.vibrate(100); stopScan(); processQR(result.getText()); }
    });
  } catch (e) {
    scanZone.classList.remove('scan-loading');
    document.getElementById('scanPlaceholder').style.display = 'block';
    document.getElementById('scanResult').innerHTML = `<div class="result-box fail"><h3 style="color:var(--red)">Câmera indisponível</h3><p>Verifique as permissões.</p><button class="btn btn-ghost" style="margin-top:12px" onclick="startScan()">🔄 Tentar novamente</button></div>`;
    isScanning = false;
  }
}

function stopScan() {
  isScanning = false;
  if (zxingReader) try { zxingReader.reset(); } catch(e) {}
  const v = document.getElementById('scanVideo');
  v.style.display = 'none';
  v.srcObject = null;
  document.getElementById('scanPlaceholder').style.display = 'block';
  document.getElementById('scanCorners').classList.remove('visible');
  document.getElementById('scanLine').style.display = 'none';
  document.getElementById('btnStopScan').style.display = 'none';
  document.getElementById('scanZone').classList.remove('scan-loading');
}

async function loadZxingLibrary() {
  return new Promise((resolve) => {
    if (window.ZXing) return resolve();
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/@zxing/library@latest/umd/index.min.js';
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
}

// ============================================================
// SONS DE ACESSO LIBERADO / NEGADO
// ============================================================
let audioCtxSom = null;
function vibrar(padrao) {
  try {
    if (navigator.vibrate) navigator.vibrate(padrao);
  } catch (e) { /* navegador não suporta */ }
}

function playSom(tipo) {
  try {
    if (!audioCtxSom) audioCtxSom = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtxSom.state === 'suspended') audioCtxSom.resume();
    const ctx = audioCtxSom;

    if (tipo === 'liberado') {
      // Acorde ascendente estilo "sino" (3 notas), som positivo e claro
      const notas = [523.25, 659.25, 783.99]; // Dó, Mi, Sol
      notas.forEach((freq, i) => {
        const inicio = ctx.currentTime + i * 0.09;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, inicio);
        gain.gain.setValueAtTime(0.0001, inicio);
        gain.gain.exponentialRampToValueAtTime(0.28, inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.35);
        osc.start(inicio);
        osc.stop(inicio + 0.36);
      });
      vibrar(120);
    } else {
      // Dois bipes graves e curtos, som de alerta/negado
      [0, 0.18].forEach((delay) => {
        const inicio = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, inicio);
        gain.gain.setValueAtTime(0.0001, inicio);
        gain.gain.exponentialRampToValueAtTime(0.25, inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, inicio + 0.16);
        osc.start(inicio);
        osc.stop(inicio + 0.17);
      });
      vibrar([120, 80, 120]);
    }
  } catch (e) {
    console.log('⚠️ Não foi possível tocar o som:', e.message);
  }
}

async function processQR(id) {
  if (!Utils.isOnline()) { showToast('Sem conexão com a internet'); return; }
  const div = document.getElementById('scanResult');
  div.innerHTML = '<p style="text-align:center;color:var(--text2);font-size:13px;padding:20px 0">🔍 Verificando...</p>';
  const portaria = getPortaria();
  if (!portaria) { div.innerHTML = '<div class="result-box fail"><h3>Sessão expirada</h3></div>'; return; }
  try {
    let motoristaQuery = supa.from('motoristas').select('*').eq('id', id);
    const clienteId = getClienteId();
    if (clienteId) motoristaQuery = motoristaQuery.eq('portaria_id', clienteId);
    const { data: m, error } = await motoristaQuery.maybeSingle();
    const dt = Utils.now();
    const fotoUrl = m ? Utils.safeImageUrl(m.foto_url) : '';
    const foto = fotoUrl ? `<img class="result-photo" src="${fotoUrl}" alt="">` : '';
    if (error || !m) {
      div.innerHTML = `<div class="result-box fail"><svg viewBox="0 0 24 24" style="stroke:var(--red);fill:none;stroke-width:2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><h3 style="color:var(--red)">QR Code inválido</h3></div>`;
      playSom('negado');
      await supa.from('validacoes').insert({ motorista_id: null, motorista_nome: 'QR inválido', portaria_id: getClienteId(), portaria_nome: portaria.nome, unidade_id: getUnidadeAtivaId(), ok: false, dt });
      return;
    }
    
    if (m.qr_validade && m.qr_validade !== 0) {
      const criadoEm = new Date(m.criado_em);
      const diasValidade = m.qr_validade || 7;
      const dataExpiracao = new Date(criadoEm);
      dataExpiracao.setDate(dataExpiracao.getDate() + diasValidade);
      if (new Date() > dataExpiracao) {
        div.innerHTML = `<div class="result-box fail">${foto}<svg viewBox="0 0 24 24" style="stroke:var(--amber);fill:none;stroke-width:2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg><h3 style="color:var(--amber)">QR Code expirado</h3><p class="result-name">${Utils.escapeHtml(m.nome)}</p><p class="result-sub">Validade: ${Number(diasValidade)} dias</p></div>`;
        playSom('negado');
        await supa.from('validacoes').insert({ motorista_id: m.id, motorista_nome: m.nome, motorista_placa: m.placa||'', motorista_empresa: m.empresa||'', portaria_id: getClienteId(), portaria_nome: portaria.nome, unidade_id: getUnidadeAtivaId(), ok: false, dt });
        return;
      }
    }
    
    if (m.status === 'bloqueado') {
      div.innerHTML = `<div class="result-box fail">${foto}<svg viewBox="0 0 24 24" style="stroke:var(--red);fill:none;stroke-width:2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg><h3 style="color:var(--red)">Acesso negado</h3><p class="result-name">${Utils.escapeHtml(m.nome)}</p><p class="result-sub">Status: bloqueado</p></div>`;
      playSom('negado');
      await supa.from('validacoes').insert({ motorista_id: m.id, motorista_nome: m.nome, motorista_placa: m.placa||'', motorista_empresa: m.empresa||'', portaria_id: getClienteId(), portaria_nome: portaria.nome, unidade_id: getUnidadeAtivaId(), ok: false, dt });
      return;
    }
    pendingValidation = { motorista: m, portaria, ok: m.status === 'autorizado' };
    playSom('liberado');
    const corStatus = m.status === 'autorizado' ? 'var(--green)' : 'var(--amber)';
    div.innerHTML = `
      <div class="result-box ok">
        ${foto}
        <h3 style="color:${corStatus}">${m.status === 'autorizado' ? 'Motorista autorizado' : 'Status pendente'}</h3>
        <p class="result-name">${Utils.escapeHtml(m.nome)}</p>
        <p class="result-sub">${Utils.escapeHtml(m.placa || '—')} · ${Utils.escapeHtml(m.empresa || '—')}</p>
        <div class="dir-btns" id="dirBtnsContainer">
          <button class="dir-btn entrada" onclick="selecionarTipoRegistro('entrada')">↓ Entrada</button>
          <button class="dir-btn saida" onclick="selecionarTipoRegistro('saida')">↑ Saída</button>
        </div>
        <div id="entradaFields" style="display:none;">
          <div class="field" style="margin-top:12px;">
            <label>A SERVIÇO DE:</label>
            <input type="text" id="servicoEmpresa" placeholder="Nome da empresa" style="width:100%;padding:10px 12px;background:var(--bg3);border:1px solid var(--border2);border-radius:var(--radius-sm);color:var(--text);font-size:14px;">
          </div>
          <div class="field">
            <label>TIPO DE SERVIÇO:</label>
            <div class="servico-options">
              <button class="servico-btn" onclick="selecionarServico('carga')">📦 Carga</button>
              <button class="servico-btn" onclick="selecionarServico('descarga')">📤 Descarga</button>
              <button class="servico-btn" onclick="selecionarServico('pernoite')">🌙 Pernoite</button>
            </div>
          </div>
          <div class="dir-btns">
            <button class="dir-btn entrada" style="flex:1 1 100%;" onclick="registrarDirecao('entrada')">✓ Confirmar Entrada</button>
          </div>
        </div>
      </div>`;
  } catch (e) {
    div.innerHTML = `<div class="result-box fail"><h3 style="color:var(--red)">Erro</h3></div>`;
  }
}

function selecionarServico(tipo) {
  selectedServico = tipo;
  document.querySelectorAll('.servico-btn').forEach(btn => {
    const btnTipo = (btn.getAttribute('onclick').match(/selecionarServico\('([a-z]+)'\)/) || [])[1];
    btn.classList.toggle('selected', btnTipo === tipo);
  });
}

function selecionarTipoRegistro(tipo) {
  if (tipo === 'saida') {
    registrarDirecao('saida');
    return;
  }
  const entradaFields = document.getElementById('entradaFields');
  const dirBtnsContainer = document.getElementById('dirBtnsContainer');
  if (entradaFields) entradaFields.style.display = 'block';
  if (dirBtnsContainer) dirBtnsContainer.style.display = 'none';
}

async function registrarDirecao(tipo) {
  if (!pendingValidation) return;
  if (!Utils.isOnline()) { showToast('Sem conexão com a internet'); return; }
  
  document.querySelectorAll('.dir-btn').forEach(btn => btn.disabled = true);
  const { motorista: m, portaria, ok } = pendingValidation;
  const dt = Utils.now();
  const servicoEmpresa = document.getElementById('servicoEmpresa')?.value?.trim() || '';
  const servico = (tipo === 'entrada') ? selectedServico : null;
  try {
    await supa.from('validacoes').insert({
      motorista_id: m.id, motorista_nome: m.nome, motorista_placa: m.placa||'', motorista_empresa: m.empresa||'',
      portaria_id: getClienteId(), portaria_nome: portaria.nome, unidade_id: getUnidadeAtivaId(), tipo, servico, empresa_servico: servicoEmpresa||null, ok, dt
    });
    const corStatus = ok ? 'var(--green)' : 'var(--amber)';
    const fotoUrl = Utils.safeImageUrl(m.foto_url);
    const foto = fotoUrl ? `<img class="result-photo" src="${fotoUrl}" alt="">` : '';
    const servicoLabel = servico ? ` · ${servico.charAt(0).toUpperCase() + servico.slice(1)}` : '';
    const empresaLabel = servicoEmpresa ? ` · ${Utils.escapeHtml(servicoEmpresa)}` : '';
    document.getElementById('scanResult').innerHTML = `
      <div class="result-box ok">
        ${foto}
        <h3 style="color:${corStatus}">${tipo === 'entrada' ? 'Entrada registrada' : 'Saída registrada'}${servicoLabel}</h3>
        <p class="result-name">${Utils.escapeHtml(m.nome)}</p>
        <p class="result-sub">${Utils.escapeHtml(m.placa||'—')} · ${Utils.escapeHtml(m.empresa||'—')}${empresaLabel}</p>
      </div>`;
    pendingValidation = null;
    selectedServico = null;
    showToast(tipo === 'entrada' ? 'Entrada registrada ✓' : 'Saída registrada ✓');
  } catch (e) { showToast('Erro ao registrar. Tente novamente.'); }
  finally { document.querySelectorAll('.dir-btn').forEach(btn => btn.disabled = false); }
}

// ============================================================
// CÁLCULO DE TEMPO DE PERMANÊNCIA
// ============================================================
function formatarDuracao(ms) {
  if (ms == null || ms < 0) return '';
  const totalMin = Math.round(ms / 60000);
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const min = totalMin % 60;
  let partes = [];
  if (dias > 0) partes.push(`${dias}d`);
  if (horas > 0) partes.push(`${horas}h`);
  if (min > 0 || partes.length === 0) partes.push(`${min}min`);
  return partes.join(' ');
}

// Recebe a lista de validações (qualquer ordem) e retorna um Map
// da chave (dt do registro de saída) -> duração em ms desde a entrada correspondente do mesmo motorista.
function calcularTemposPermanencia(data) {
  const permanencias = new Map();
  const porMotorista = {};
  data.forEach(v => {
    if (!v.motorista_id) return;
    if (!porMotorista[v.motorista_id]) porMotorista[v.motorista_id] = [];
    porMotorista[v.motorista_id].push(v);
  });
  Object.values(porMotorista).forEach(registros => {
    registros.sort((a, b) => new Date(a.dt) - new Date(b.dt));
    let entradaAtual = null;
    registros.forEach(r => {
      if (r.tipo === 'entrada' && r.ok) {
        entradaAtual = r;
      } else if (r.tipo === 'saida' && r.ok) {
        if (entradaAtual) {
          const ms = new Date(r.dt) - new Date(entradaAtual.dt);
          permanencias.set(r, ms);
        }
        entradaAtual = null;
      }
    });
  });
  return permanencias;
}

// ============================================================
