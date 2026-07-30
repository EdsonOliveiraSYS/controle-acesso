// ============================================================
// JAVASCRIPT - CORRIGIDO
// ============================================================

// ============================================================
// VERSÃO E SERVICE WORKER
// ============================================================
const APP_VERSION = '3.2.0';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('/controle-acesso/sw.js', { scope: '/controle-acesso/' })
      .then(r => setInterval(() => r.update(), 60000))
      .catch(err => console.log('SW error:', err));
  });
}

let isRefreshing = false;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isRefreshing) {
      isRefreshing = true;
      showToast('🔄 Nova versão disponível! Recarregando...', 1500);
      setTimeout(() => window.location.reload(), 1000);
    }
  });
}

async function forceUpdate() {
  if (!('serviceWorker' in navigator)) {
    showToast('⚠️ Seu navegador não suporta atualização automática', 3000);
    return;
  }
  try {
    showToast('🔄 Atualizando aplicação...', 3000);
    const registrations = await navigator.serviceWorker.getRegistrations();
    if (!registrations.length) { showToast('ℹ️ Nenhuma atualização disponível', 2000); return; }
    for (let reg of registrations) await reg.unregister();
    await new Promise(r => setTimeout(r, 1000));
    window.location.reload(true);
  } catch (error) {
    showToast('❌ Erro ao atualizar. Tente F5.', 4000);
  }
}
window.forceUpdate = forceUpdate;

// ============================================================
// TEMA CLARO/ESCURO
// ============================================================
const THEME_KEY = 'portariapro_tema';

function aplicarTema(tema) {
  const btnTheme = document.getElementById('btnTheme');
  if (tema === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    if (btnTheme) btnTheme.textContent = '🌙';
  } else {
    document.documentElement.removeAttribute('data-theme');
    if (btnTheme) btnTheme.textContent = '☀️';
  }
  localStorage.setItem(THEME_KEY, tema);
}

function alternarTema() {
  const atual = document.documentElement.getAttribute('data-theme');
  const novo = atual === 'light' ? 'dark' : 'light';
  aplicarTema(novo);
  showToast(novo === 'light' ? '☀️ Modo claro ativado' : '🌙 Modo escuro ativado', 1500);
  setTimeout(atualizarCoresGraficos, 200);
}

function carregarTema() {
  const salvo = localStorage.getItem(THEME_KEY);
  if (salvo === 'light') {
    aplicarTema('light');
  } else {
    aplicarTema('dark');
  }
}

function atualizarCoresGraficos() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  const corTexto = isLight ? '#333' : '#8BB4C4';
  const corGrid = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(26, 91, 110, 0.15)';
  
  Object.keys(chartInstances).forEach(key => {
    const chart = chartInstances[key];
    if (chart && chart.options) {
      try {
        if (chart.options.plugins && chart.options.plugins.legend) {
          chart.options.plugins.legend.labels.color = corTexto;
        }
        if (chart.options.scales) {
          if (chart.options.scales.x) {
            chart.options.scales.x.ticks.color = corTexto;
            chart.options.scales.x.grid.color = corGrid;
          }
          if (chart.options.scales.y) {
            chart.options.scales.y.ticks.color = corTexto;
            chart.options.scales.y.grid.color = corGrid;
          }
        }
        chart.update();
      } catch(e) {}
    }
  });
}

// ============================================================
// CONFIGURAÇÃO SUPABASE
// ============================================================
const SUPABASE_URL = 'https://wqzbmlfiwmjhkjprnzrv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxemJtbGZpd21qaGtqcHJuenJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxMDA0MjEsImV4cCI6MjA5NzY3NjQyMX0.vza4qGtnkwq4LMM8HNCoHrfOPb8gzC4wse-qk9Yax9M';

// ============================================================
// UTILITÁRIOS
// ============================================================
const Utils = {
  now: () => new Date().toISOString(),
  formatCPF: (v) => {
    let val = v.replace(/\D/g,'');
    if (val.length > 3) val = val.slice(0,3) + '.' + val.slice(3);
    if (val.length > 7) val = val.slice(0,7) + '.' + val.slice(7);
    if (val.length > 11) val = val.slice(0,11) + '-' + val.slice(11,13);
    return val;
  },
  formatPhone: (v) => {
    let val = v.replace(/\D/g,'');
    if (val.length > 2) val = '(' + val.slice(0,2) + ') ' + val.slice(2);
    if (val.length > 10) val = val.slice(0,10) + '-' + val.slice(10);
    return val;
  },
  initials: (nome) => {
    const partes = nome.trim().split(' ');
    if (partes.length >= 2) return (partes[0][0] + partes[partes.length-1][0]).toUpperCase();
    return (nome[0] || '?').toUpperCase();
  },
  validateCPF: (cpf) => {
    const val = cpf.replace(/\D/g,'');
    if (val.length !== 11 || /^(\d)\1+$/.test(val)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += parseInt(val.charAt(i)) * (10 - i);
    let rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    if (rev !== parseInt(val.charAt(9))) return false;
    sum = 0;
    for (let i = 0; i < 10; i++) sum += parseInt(val.charAt(i)) * (11 - i);
    rev = 11 - (sum % 11);
    if (rev === 10 || rev === 11) rev = 0;
    return rev === parseInt(val.charAt(10));
  },
  validateCNH: (cnh) => cnh.replace(/\D/g,'').length === 11,
  isOnline: () => navigator.onLine,
  escapeHtml: (str) => {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  debounce: (fn, delay = 300) => {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
  },
  formatDate: (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  },
  parseDate: (dateStr) => {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    return new Date(parts[0], parts[1] - 1, parts[2]);
  },
  generateUUID: function() {
    if (crypto && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  },
  getRoleLabel: function(tipo) {
    const labels = {
      'administrador': '👑 Administrador',
      'portaria': '🛠️ Portaria',
      'operador': '🚦 Operador',
      'validacoes': '👁️ Validações'
    };
    return labels[tipo] || tipo;
  },
  getRoleIcon: function(tipo) {
    const icons = {
      'administrador': '👑',
      'portaria': '🛠️',
      'operador': '🚦',
      'validacoes': '👁️'
    };
    return icons[tipo] || '👤';
  }
};

// ============================================================
// ESTADO GLOBAL
// ============================================================
let supa = null;
let currentUser = null;
let currentPortaria = null;
let modoRecuperacaoSenha = false;
let minhasUnidades = [];
let unidadeAtivaId = null;
let allUsers = [];
let currentDriverId = null;
let editDriverId = null;
let zxingReader = null;
let allMotoristas = [];
let allValidacoes = [];
let fotoFile = null;
let editFotoFile = null;
let pendingValidation = null;
let isScanning = false;
let isLoadingMore = false;
let hasMoreData = true;
let currentPage = 0;
const PAGE_SIZE = 20;
let selectedServico = null;
let allPortarias = [];
let chartInstances = {};
let dashboardLoaded = false;
let conviteAtual = null;
let ultimoLinkConvite = '';
let qrWhatsAtual = '';
let qrDriverId = '';

let todasPortarias = [];
let todasAssinaturas = [];
let planosDisponiveis = [];

// ============================================================
// PLANOS PRÉ-CONFIGURADOS
// ============================================================
const PLANOS_PADRAO = [
  { chave: 'basico', nome: 'Básico', descricao: '1 portaria e até 3 operadores', valor_mensal: 149.00, max_portarias: 1, max_operadores: 3, possui_suporte: false, possui_relatorios: false, ativo: true },
  { chave: 'profissional', nome: 'Profissional', descricao: '3 portarias, 5 operadores, relatórios e suporte', valor_mensal: 299.00, max_portarias: 3, max_operadores: 5, possui_suporte: true, possui_relatorios: true, ativo: true },
  { chave: 'enterprise', nome: 'Enterprise', descricao: 'Conforme unidades, integrações e SLA', valor_mensal: 599.00, max_portarias: 999, max_operadores: 999, possui_suporte: true, possui_relatorios: true, ativo: true }
];

// ============================================================
// LOADING E TOAST
// ============================================================
function showLoading(text) {
  document.getElementById('loadingText').textContent = text || 'Carregando...';
  document.getElementById('loadingOverlay').classList.add('active');
}
function hideLoading() {
  document.getElementById('loadingOverlay').classList.remove('active');
}
function showToast(msg, duration) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timeout);
  t._timeout = setTimeout(() => t.classList.remove('show'), duration || 2500);
}

// ============================================================
// SUPABASE
// ============================================================
function initSupabase() {
  try {
    supa = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('✅ Supabase conectado!');
    return true;
  } catch (e) {
    console.error('❌ Erro ao conectar ao Supabase:', e);
    return false;
  }
}

// ============================================================
// CRIAÇÃO DO USUÁRIO ADMINISTRADOR
// ============================================================
async function criarUsuarioAdministrador() {
  try {
    console.log('👑 Verificando usuário administrador...');
    
    const { data: loginData, error: loginError } = await supa.auth.signInWithPassword({
      email: 'portariapro@proton.me',
      password: 'Admin@2024'
    });

    if (!loginError && loginData?.user) {
      console.log('✅ Usuário administrador já existe e está logado');
      return true;
    }

    console.log('👑 Criando usuário administrador...');
    const { data: authData, error: authError } = await supa.auth.signUp({
      email: 'portariapro@proton.me',
      password: 'Admin@2024',
      options: {
        data: {
          nome: 'Administrador',
          tipo: 'administrador'
        }
      }
    });

    if (authError) {
      if (authError.message.includes('already registered')) {
        console.log('⚠️ Usuário já registrado');
        const { data: retryLogin, error: retryError } = await supa.auth.signInWithPassword({
          email: 'portariapro@proton.me',
          password: 'Admin@2024'
        });
        if (!retryError && retryLogin?.user) {
          console.log('✅ Login com administrador bem sucedido!');
          return true;
        }
        return true;
      }
      throw new Error(authError.message);
    }

    if (!authData || !authData.user) {
      throw new Error('Falha ao criar usuário administrador');
    }

    try {
      await supa.from('portarias').insert({
        id: authData.user.id,
        nome: 'Sistema Administrador',
        email: 'portariapro@proton.me',
        tipo: 'administrador',
        plano: 'enterprise',
        codigo: 'ADMIN_' + Math.random().toString(36).substring(2, 8).toUpperCase()
      });
    } catch (e) {
      console.log('⚠️ Erro ao criar portaria administrador:', e.message);
    }

    console.log('✅ Usuário administrador criado com sucesso!');
    console.log('📧 Email: portariapro@proton.me');
    console.log('🔑 Senha: Admin@2024');
    return true;

  } catch (e) {
    console.error('❌ Erro ao criar usuário administrador:', e);
    return false;
  }
}

// ============================================================
// FUNÇÃO PARA CRIAR PLANOS PADRÃO
// ============================================================
async function criarPlanosPadrao() {
  try {
    console.log('📋 Verificando planos padrão...');
    
    const { data: existing, error: checkError } = await supa
      .from('planos')
      .select('chave')
      .limit(1);
    
    if (checkError) {
      if (checkError.message.includes('relation "planos" does not exist')) {
        console.log('⚠️ Tabela planos não existe. Pulando criação de planos padrão.');
        return;
      }
      throw checkError;
    }
    
    if (existing && existing.length > 0) {
      console.log('✅ Planos já existem no banco de dados');
      const { data: planos } = await supa.from('planos').select('*').eq('ativo', true);
      if (planos && planos.length > 0) {
        planosDisponiveis = planos;
      } else {
        planosDisponiveis = PLANOS_PADRAO;
      }
      return;
    }
    
    console.log('📋 Criando planos padrão...');
    
    for (const plano of PLANOS_PADRAO) {
      try {
        const { error: insertError } = await supa
          .from('planos')
          .insert({
            chave: plano.chave,
            nome: plano.nome,
            descricao: plano.descricao,
            valor_mensal: plano.valor_mensal,
            max_portarias: plano.max_portarias,
            max_operadores: plano.max_operadores,
            possui_suporte: plano.possui_suporte,
            possui_relatorios: plano.possui_relatorios,
            ativo: plano.ativo
          });
        
        if (insertError) {
          if (!insertError.message.includes('duplicate')) {
            console.warn(`⚠️ Erro ao criar plano ${plano.chave}:`, insertError.message);
          }
        }
      } catch (e) {
        console.warn(`⚠️ Erro ao inserir plano ${plano.chave}:`, e.message);
      }
    }
    
    const { data: planos } = await supa.from('planos').select('*').eq('ativo', true);
    planosDisponiveis = (planos && planos.length > 0) ? planos : PLANOS_PADRAO;
    
    console.log('✅ Planos padrão criados com sucesso!');
    
  } catch (e) {
    console.warn('⚠️ Erro ao criar planos padrão:', e.message);
    planosDisponiveis = PLANOS_PADRAO;
  }
}

// ============================================================
// FUNÇÃO PARA VERIFICAR TABELAS
// ============================================================
async function verificarTabelas() {
  try {
    const { error: planError } = await supa
      .from('planos')
      .select('id')
      .limit(1);
    
    if (planError && planError.message.includes('relation "planos" does not exist')) {
      console.log('⚠️ Tabela planos não existe.');
      showToast('⚠️ Tabelas do sistema não existem. Execute o SQL no Supabase.', 5000);
      return false;
    }
    
    const { error: assError } = await supa
      .from('assinaturas')
      .select('id')
      .limit(1);
    
    if (assError && assError.message.includes('relation "assinaturas" does not exist')) {
      console.log('⚠️ Tabela assinaturas não existe.');
      showToast('⚠️ Tabelas do sistema não existem. Execute o SQL no Supabase.', 5000);
      return false;
    }
    
    console.log('✅ Tabelas existem!');
    return true;
    
  } catch (e) {
    console.error('❌ Erro ao verificar tabelas:', e);
    return false;
  }
}

// ============================================================
// SISTEMA DE CONVITES
// ============================================================
async function enviarConviteEmail() {
  const email = document.getElementById('inviteEmail').value.trim();
  const nome = document.getElementById('inviteNome').value.trim();
  const role = document.getElementById('inviteRole').value;
  let isValid = true;

  if (!email || !email.includes('@')) {
    showToast('⚠️ Digite um email válido', 3000);
    isValid = false;
  }
  if (!nome || nome.length < 3) {
    showToast('⚠️ Digite um nome válido', 3000);
    isValid = false;
  }

  if (!isValid) return;

  const btn = event?.target;
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Enviando...'; }
  document.getElementById('inviteStatus').textContent = '⏳ Enviando convite...';

  try {
    const portaria = getPortaria();
    if (!portaria) throw new Error('Sessão expirada');

    if (role === 'operador' || role === 'portaria') {
      const { data: planoData } = await supa
        .from('planos')
        .select('max_operadores')
        .eq('chave', portaria.plano || 'basico')
        .single();
      
      const maxOperadores = planoData?.max_operadores || 3;
      
      const { count, error: countError } = await supa
        .from('portarias')
        .select('*', { count: 'exact', head: true })
        .eq('portaria_id', portaria.id)
        .in('tipo', ['portaria', 'operador']);
      
      if (!countError && count >= maxOperadores) {
        throw new Error(`Limite de ${maxOperadores} operadores atingido para o plano ${portaria.plano || 'Básico'}`);
      }
    }

    const { data: existingUser } = await supa
      .from('portarias')
      .select('id, email')
      .eq('email', email)
      .maybeSingle();

    if (existingUser) {
      throw new Error(`Este email já está cadastrado (${existingUser.email})`);
    }

    const codigo = 'CONV_' + Math.random().toString(36).substring(2, 10).toUpperCase();

    if ((role === 'operador' || role === 'validacoes')) {
      const unidadeSelecionada = document.getElementById('inviteUnidade').value;
      if (!unidadeSelecionada) {
        throw new Error('Cadastre e selecione uma unidade para vincular este usuário');
      }
    }
    const unidadeConvite = (role === 'operador' || role === 'validacoes')
      ? document.getElementById('inviteUnidade').value
      : null;

    await supa.from('convites').insert({
      email: email,
      nome: nome,
      role: role,
      portaria_id: portaria.id,
      portaria_nome: portaria.nome,
      unidade_id: unidadeConvite,
      codigo: codigo,
      criado_por: portaria.id,
      status: 'pendente',
      expira_em: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
    });

    ultimoLinkConvite = `${window.location.origin}${window.location.pathname}?convite=${codigo}`;

    const assunto = `Convite PortariaPro - ${portaria.nome}`;
    const corpo = 
      `Olá ${nome},\n\n` +
      `Você foi convidado para se cadastrar na portaria "${portaria.nome}" como ${Utils.getRoleLabel(role)}.\n\n` +
      `🔗 Clique no link para criar sua conta: ${ultimoLinkConvite}\n\n` +
      `O link expira em 7 dias.\n\n` +
      `Att,\nPortariaPro`;

    window.open(`mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`, '_blank');

    document.getElementById('inviteStatus').textContent = '✅ Convite enviado por email!';
    showToast('✅ Convite enviado!', 3000);

    document.getElementById('inviteEmail').value = '';
    document.getElementById('inviteNome').value = '';

    setTimeout(() => {
      document.getElementById('inviteModal').classList.remove('open');
    }, 2000);

  } catch (e) {
    console.error('❌ Erro ao enviar convite:', e);
    document.getElementById('inviteStatus').textContent = '❌ ' + e.message;
    showToast('Erro: ' + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '✉️ Email'; }
  }
}

async function enviarConviteWhatsApp() {
  showToast('📱 Função WhatsApp em desenvolvimento', 2000);
}

async function copiarLinkConvite() {
  showToast('📋 Link copiado!', 2000);
}

function closeInviteModal(e) {
  if (e.target === document.getElementById('inviteModal')) {
    document.getElementById('inviteModal').classList.remove('open');
  }
}

// ============================================================
// PROCESSAMENTO DE CONVITE
// ============================================================
async function processarConvite() {
  const urlParams = new URLSearchParams(window.location.search);
  const codigo = urlParams.get('convite');

  if (!codigo) {
    console.log('ℹ️ Nenhum convite na URL');
    return;
  }

  console.log('🔍 Processando convite:', codigo);

  try {
    if (!supa) {
      console.log('⏳ Aguardando Supabase...');
      let tentativas = 0;
      await new Promise(resolve => {
        const check = setInterval(() => {
          tentativas++;
          if (supa || tentativas > 20) {
            clearInterval(check);
            resolve();
          }
        }, 200);
      });
    }

    if (!supa) {
      console.error('❌ Supabase não disponível');
      showToast('⚠️ Erro de conexão. Recarregue a página.', 4000);
      return;
    }

    let invite = null;
    let erroTabela = false;
    
    try {
      const { data, error } = await supa
        .from('convites')
        .select('*')
        .eq('codigo', codigo)
        .eq('status', 'pendente')
        .maybeSingle();
      
      if (error) {
        if (error.message.includes('relation "convites" does not exist')) {
          console.warn('⚠️ Tabela convites não existe');
          erroTabela = true;
        } else {
          throw error;
        }
      } else {
        invite = data;
      }
    } catch (e) {
      if (e.message.includes('relation "convites" does not exist')) {
        erroTabela = true;
      } else {
        throw e;
      }
    }

    if (erroTabela) {
      showToast('⚠️ Sistema de convites não configurado.', 5000);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      return;
    }

    if (!invite) {
      console.log('❌ Convite não encontrado ou já usado');
      showToast('❌ Convite inválido ou expirado', 4000);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      return;
    }

    if (new Date(invite.expira_em) < new Date()) {
      console.log('❌ Convite expirado');
      await supa.from('convites').update({ status: 'expirado' }).eq('codigo', codigo);
      showToast('❌ Convite expirado', 4000);
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      return;
    }

    console.log('✅ Convite válido para:', invite.nome);

    document.getElementById('registerNome').value = invite.nome;
    document.getElementById('registerEmail').value = invite.email;
    
    showToast(`📧 Cadastre-se para entrar na portaria "${invite.portaria_nome}" como ${Utils.getRoleLabel(invite.role)}`, 4000);
    
    conviteAtual = {
      codigo: codigo,
      portaria_id: invite.portaria_id,
      role: invite.role,
      nome: invite.nome,
      email: invite.email
    };

    mostrarCadastro();

  } catch (e) {
    console.error('❌ Erro ao processar convite:', e);
    showToast('Erro ao processar convite: ' + e.message, 4000);
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }
}

// ============================================================
// AUTENTICAÇÃO
// ============================================================
function mostrarLogin() {
  document.getElementById('loginScreen').style.display = 'flex';
  document.getElementById('registerScreen').style.display = 'none';
  document.getElementById('novaSenhaScreen').style.display = 'none';
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('loginError').textContent = '';
  document.getElementById('registerError').textContent = '';
}

function mostrarCadastro() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('registerScreen').style.display = 'flex';
  document.getElementById('novaSenhaScreen').style.display = 'none';
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('loginError').textContent = '';
  document.getElementById('registerError').textContent = '';
}

function mostrarNovaSenhaScreen() {
  document.getElementById('loginScreen').style.display = 'none';
  document.getElementById('registerScreen').style.display = 'none';
  document.getElementById('mainApp').style.display = 'none';
  document.getElementById('novaSenhaScreen').style.display = 'flex';
  document.getElementById('novaSenhaError').textContent = '';
  document.getElementById('novaSenhaInput').value = '';
  document.getElementById('novaSenhaConfirmInput').value = '';
}

async function salvarNovaSenha() {
  const novaSenha = document.getElementById('novaSenhaInput').value;
  const confirmacao = document.getElementById('novaSenhaConfirmInput').value;
  const errorDiv = document.getElementById('novaSenhaError');
  const btn = document.getElementById('btnNovaSenha');
  const loadingDiv = document.getElementById('novaSenhaLoading');

  errorDiv.textContent = '';

  if (!novaSenha || novaSenha.length < 6) {
    errorDiv.textContent = 'A senha deve ter no mínimo 6 caracteres';
    return;
  }
  if (novaSenha !== confirmacao) {
    errorDiv.textContent = 'As senhas não coincidem';
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Salvando...';
  loadingDiv.textContent = 'Atualizando senha...';

  try {
    const { error } = await supa.auth.updateUser({ password: novaSenha });
    if (error) throw error;

    await supa.auth.signOut();
    currentUser = null;
    currentPortaria = null;
    localStorage.removeItem('portaria_atual');

    showToast('✅ Senha atualizada! Faça login com a nova senha.', 4000);
    mostrarLogin();
  } catch (e) {
    errorDiv.textContent = 'Erro ao salvar senha: ' + e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar nova senha';
    loadingDiv.textContent = '';
  }
}

function mostrarResetSenha() {
  document.getElementById('resetModal').classList.add('open');
  document.getElementById('resetEmail').value = '';
  document.getElementById('resetEmail').focus();
  document.getElementById('resetLoading').textContent = '';
}

function fecharResetModal() {
  document.getElementById('resetModal').classList.remove('open');
}

function closeResetModal(e) {
  if (e.target === document.getElementById('resetModal')) {
    document.getElementById('resetModal').classList.remove('open');
  }
}

function getPortaria() {
  try { return JSON.parse(localStorage.getItem('portaria_atual') || 'null'); } 
  catch(e) { return null; }
}

// ============================================================
// CADASTRO DE USUÁRIO
// ============================================================
async function fazerCadastro() {
  const convite = conviteAtual;
  
  const nome = document.getElementById('registerNome').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const password = document.getElementById('registerPassword').value;
  const confirmPassword = document.getElementById('registerConfirmPassword').value;
  let isValid = true;

  if (!nome || nome.length < 3) {
    showToast('⚠️ Digite um nome válido', 3000);
    isValid = false;
  }
  if (!email || !email.includes('@')) {
    showToast('⚠️ Digite um email válido', 3000);
    isValid = false;
  }
  if (!password || password.length < 6) {
    showToast('⚠️ A senha deve ter no mínimo 6 caracteres', 3000);
    isValid = false;
  }
  if (password !== confirmPassword) {
    showToast('⚠️ As senhas não coincidem', 3000);
    isValid = false;
  }

  if (!isValid) return;

  const btn = document.getElementById('btnRegister');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Cadastrando...';
  document.getElementById('registerLoading').textContent = 'Criando conta...';

  try {
    if (convite) {
      const { data: authData, error: authError } = await supa.auth.signUp({
        email: convite.email,
        password: password,
        options: {
          data: {
            nome: convite.nome,
            tipo: convite.role
          }
        }
      });

      if (authError) throw new Error(authError.message);

      if (!authData || !authData.user) throw new Error('Falha ao criar usuário');

      await supa.from('portarias').insert({
        id: authData.user.id,
        nome: convite.nome,
        email: convite.email,
        tipo: convite.role,
        portaria_id: convite.portaria_id,
        unidade_id: convite.unidade_id || null,
        plano: 'basico'
      });

      await supa.from('convites').update({ 
        status: 'usado',
        usado_em: new Date().toISOString()
      }).eq('codigo', convite.codigo);

      showToast('✅ Cadastro realizado com sucesso!', 3000);
      conviteAtual = null;
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      mostrarLogin();
      return;
    }

    const redirectUrl = window.location.origin + window.location.pathname;
    
    const { data: authData, error: authError } = await supa.auth.signUp({
      email,
      password,
      options: {
        data: { 
          nome: nome, 
          tipo: 'portaria' 
        },
        emailRedirectTo: redirectUrl
      }
    });

    if (authError) {
      if (authError.message.includes('rate limit')) {
        throw new Error('Muitas tentativas. Aguarde 15 minutos e tente novamente.');
      }
      throw new Error(authError.message);
    }
    if (!authData || !authData.user) throw new Error('Falha ao criar usuário');

    const { error: portariaError } = await supa
      .from('portarias')
      .insert({
        id: authData.user.id,
        nome: nome,
        email: email,
        tipo: 'portaria',
        plano: 'trial',
        codigo: 'PORT_' + Math.random().toString(36).substring(2, 8).toUpperCase()
      });

    if (portariaError) {
      throw new Error('Erro ao criar perfil: ' + portariaError.message);
    }

    try {
      await supa.from('assinaturas').insert({
        portaria_id: authData.user.id,
        plano: 'trial',
        status: 'trial',
        valor_mensal: 0,
        data_vencimento: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });
    } catch (e) {
      console.log('⚠️ Erro ao criar assinatura trial:', e.message);
    }

    showToast('✅ Conta criada! Você tem 7 dias de teste grátis. Faça login para continuar.', 5000);
    mostrarLogin();
    document.getElementById('loginEmail').value = email;

  } catch (e) {
    console.error('❌ Erro no cadastro:', e);
    document.getElementById('registerError').textContent = 'Erro: ' + e.message;
    showToast('Erro ao cadastrar: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
    document.getElementById('registerLoading').textContent = '';
  }
}

// ============================================================
// LOGIN
// ============================================================
async function fazerLoginAuth() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  if (!email || !email.includes('@')) {
    showToast('⚠️ Digite um email válido', 3000);
    return;
  }
  if (!password || password.length < 6) {
    showToast('⚠️ Digite sua senha', 3000);
    return;
  }

  const btn = document.getElementById('btnLogin');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Entrando...';
  document.getElementById('loginLoading').textContent = 'Verificando credenciais...';

  try {
    const { data, error } = await supa.auth.signInWithPassword({ 
      email, 
      password 
    });
    
    if (error) {
      throw error;
    }

    if (!data || !data.user) throw new Error('Usuário não encontrado');
    if (!data.session) throw new Error('Sessão não criada');
    currentUser = data.user;

    console.log('✅ Sessão criada para:', currentUser.email);

    let { data: portaria, error: portariaError } = await supa
      .from('portarias')
      .select('*')
      .eq('id', currentUser.id)
      .maybeSingle();

    if (portariaError) throw new Error('Erro ao buscar portaria');

    if (!portaria) {
      const userData = currentUser.user_metadata || {};
      const { error: insertError } = await supa
        .from('portarias')
        .insert({
          id: currentUser.id,
          nome: userData.nome || 'Portaria',
          email: email,
          tipo: userData.tipo || 'portaria',
          plano: 'basico'
        });
      
      if (!insertError) {
        const { data: newPortaria } = await supa
          .from('portarias')
          .select('*')
          .eq('id', currentUser.id)
          .single();
        portaria = newPortaria;
      }
    }

    const bloqueado = await verificarBloqueioAssinatura(portaria);
    if (bloqueado) {
      await supa.auth.signOut();
      localStorage.removeItem('portaria_atual');
      currentUser = null;
      currentPortaria = null;
      document.getElementById('loginError').textContent = 'Seu período de teste expirou ou sua assinatura está vencida. Contate o administrador para reativar seu acesso.';
      showToast('⚠️ Acesso bloqueado. Fale com o administrador.', 5000);
      return;
    }

    currentPortaria = portaria;
    localStorage.setItem('portaria_atual', JSON.stringify({
      id: currentUser.id,
      nome: portaria?.nome || currentUser.user_metadata?.nome || 'Portaria',
      tipo: portaria?.tipo || currentUser.user_metadata?.tipo || 'portaria',
      email: email,
      plano: portaria?.plano || 'basico'
    }));

    showToast('✅ Login realizado com sucesso!', 2000);
    await iniciarApp();

  } catch (e) {
    console.error('❌ Erro no login:', e);
    document.getElementById('loginError').textContent = 'Erro: ' + e.message;
    showToast('Erro ao fazer login: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
    document.getElementById('loginLoading').textContent = '';
  }
}

// ============================================================
// RESET SENHA
// ============================================================
async function enviarResetSenha() {
  const email = document.getElementById('resetEmail').value.trim();
  const loadingDiv = document.getElementById('resetLoading');
  const btn = document.getElementById('btnReset');

  if (!email || !email.includes('@')) {
    showToast('⚠️ Digite um email válido', 3000);
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Enviando...';
  loadingDiv.textContent = 'Enviando link de recuperação...';

  try {
    const redirectUrl = window.location.origin + window.location.pathname;
    
    const { data, error } = await supa.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });
    
    if (error) {
      if (error.message.includes('User not found')) {
        throw new Error('Email não encontrado no sistema');
      } else if (error.message.includes('rate limit')) {
        throw new Error('Muitas tentativas. Aguarde 5 minutos.');
      } else {
        throw new Error(error.message);
      }
    }
    
    showToast('✅ Link de recuperação enviado para seu email!', 5000);
    loadingDiv.textContent = '✅ Email enviado! Verifique sua caixa de entrada.';
    
    setTimeout(() => {
      document.getElementById('resetModal').classList.remove('open');
      loadingDiv.textContent = '';
    }, 3000);
    
  } catch (e) {
    console.error('❌ Erro:', e);
    showToast('❌ Erro: ' + e.message, 4000);
    loadingDiv.textContent = '❌ ' + e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Enviar link';
    setTimeout(() => {
      if (!loadingDiv.textContent.includes('✅')) {
        loadingDiv.textContent = '';
      }
    }, 5000);
  }
}

// ============================================================
// LOGOUT
// ============================================================
async function logoutAuth() {
  if (!confirm('Deseja sair?')) return;
  try {
    await supa.auth.signOut();
    localStorage.removeItem('portaria_atual');
    localStorage.removeItem('supabase.auth.token');
    currentUser = null;
    currentPortaria = null;
    mostrarLogin();
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPassword').value = '';
    showToast('✅ Desconectado com sucesso', 2000);
  } catch (e) {
    console.error('❌ Erro ao sair:', e);
    showToast('Erro ao sair: ' + e.message);
  }
}

// ============================================================
// VERIFICAR BLOQUEIO DE ASSINATURA (TRIAL / VENCIDA)
// ============================================================
async function verificarBloqueioAssinatura(portaria) {
  try {
    if (!portaria || portaria.tipo === 'administrador') return false;

    const { data: assinatura, error } = await supa
      .from('assinaturas')
      .select('*')
      .eq('portaria_id', portaria.id)
      .maybeSingle();

    if (error || !assinatura) return false;

    if (assinatura.status === 'vencida' || assinatura.status === 'cancelada') {
      return true;
    }

    if (assinatura.status === 'trial' && assinatura.data_vencimento) {
      const venceu = new Date(assinatura.data_vencimento).getTime() < Date.now();
      if (venceu) {
        try {
          await supa.from('assinaturas').update({
            status: 'vencida',
            updated_at: new Date().toISOString()
          }).eq('portaria_id', portaria.id);
        } catch (e) {
          console.log('⚠️ Erro ao marcar trial como vencido:', e.message);
        }
        return true;
      }
    }

    return false;
  } catch (e) {
    console.error('❌ Erro ao verificar bloqueio de assinatura:', e);
    return false;
  }
}

// ============================================================
// VERIFICAR SESSÃO
// ============================================================
async function verificarSessao() {
  try {
    console.log('🔍 Verificando sessão...');

    if (modoRecuperacaoSenha) {
      console.log('🔑 Sessão de recuperação de senha — aguardando definição de nova senha');
      return false;
    }

    const { data: { session }, error: sessionError } = await supa.auth.getSession();
    
    if (sessionError) {
      console.error('❌ Erro ao obter sessão:', sessionError);
      return false;
    }

    if (!session) {
      console.log('ℹ️ Nenhuma sessão ativa');
      return false;
    }

    console.log('✅ Sessão encontrada para:', session.user.email);
    currentUser = session.user;

    if (session.expires_at && Date.now() > session.expires_at * 1000) {
      console.log('⚠️ Token expirado. Tentando renovar...');
      const { error: refreshError } = await supa.auth.refreshSession();
      if (refreshError) {
        console.error('❌ Erro ao renovar token:', refreshError);
        return false;
      }
    }

    const { data: portaria, error: portariaError } = await supa
      .from('portarias')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();

    if (portariaError) {
      console.error('❌ Erro ao buscar portaria:', portariaError);
      const userData = session.user.user_metadata || {};
      localStorage.setItem('portaria_atual', JSON.stringify({
        id: session.user.id,
        nome: userData.nome || 'Portaria',
        tipo: userData.tipo || 'portaria',
        email: session.user.email,
        plano: 'basico'
      }));
      currentPortaria = { id: session.user.id, nome: userData.nome || 'Portaria', tipo: userData.tipo || 'portaria', plano: 'basico' };
      await iniciarApp();
      return true;
    }

    if (portaria) {
      console.log('✅ Portaria encontrada:', portaria.nome);

      const bloqueado = await verificarBloqueioAssinatura(portaria);
      if (bloqueado) {
        console.warn('🔒 Acesso bloqueado: trial expirado ou assinatura vencida/cancelada');
        await supa.auth.signOut();
        localStorage.removeItem('portaria_atual');
        currentUser = null;
        currentPortaria = null;
        showToast('⚠️ Seu período de teste expirou. Contate o administrador.', 5000);
        return false;
      }

      currentPortaria = portaria;
      localStorage.setItem('portaria_atual', JSON.stringify({
        id: portaria.id,
        nome: portaria.nome,
        tipo: portaria.tipo || 'portaria',
        email: portaria.email || session.user.email,
        plano: portaria.plano || 'basico'
      }));
      await iniciarApp();
      return true;
    }

    console.warn('⚠️ Sessão ativa mas sem portaria');
    const userData = session.user.user_metadata || {};
    localStorage.setItem('portaria_atual', JSON.stringify({
      id: session.user.id,
      nome: userData.nome || 'Portaria',
      tipo: userData.tipo || 'portaria',
      email: session.user.email,
      plano: 'basico'
    }));
    currentPortaria = { id: session.user.id, nome: userData.nome || 'Portaria', tipo: userData.tipo || 'portaria', plano: 'basico' };
    await iniciarApp();
    return true;

  } catch (e) {
    console.error('❌ Erro ao verificar sessão:', e);
    return false;
  }
}

// ============================================================
// PERMISSÕES
// ============================================================
function getRole() {
  const user = getPortaria();
  return user?.tipo || 'portaria';
}

function isAdministrador() {
  return getRole() === 'administrador';
}

function isPortaria() {
  return getRole() === 'portaria';
}

function isOperador() {
  return getRole() === 'operador';
}

function isValidacoes() {
  return getRole() === 'validacoes';
}

function podeAcessar(pagina) {
  const role = getRole();
  const acessos = {
    'scan': ['administrador', 'portaria', 'operador', 'validacoes'],
    'cadastro': ['administrador', 'portaria', 'operador'],
    'lista': ['administrador', 'portaria', 'operador'],
    'log': ['administrador', 'portaria', 'operador', 'validacoes'],
    'dashboard': ['administrador', 'portaria', 'operador'],
    'master': ['administrador']
  };
  return acessos[pagina]?.includes(role) || false;
}

function podeCadastrarMotorista() {
  return ['administrador', 'portaria', 'operador'].includes(getRole());
}

function podeEditarMotorista() {
  return ['administrador', 'portaria', 'operador'].includes(getRole());
}

function podeExcluirMotorista() {
  return ['administrador', 'portaria'].includes(getRole());
}

function podeConvidar() {
  return ['administrador', 'portaria'].includes(getRole());
}

function atualizarCampoUnidadeConvite() {
  const role = document.getElementById('inviteRole').value;
  const campo = document.getElementById('inviteUnidadeField');
  const precisaUnidade = (role === 'operador' || role === 'validacoes');
  campo.style.display = precisaUnidade ? 'block' : 'none';
  if (precisaUnidade && !minhasUnidades.length) {
    showToast('⚠️ Cadastre uma unidade antes de convidar operador/validações', 4000);
  }
}

function podeVerUsuarios() {
  return ['administrador', 'portaria'].includes(getRole());
}

function podeVerDashboard() {
  return ['administrador', 'portaria', 'operador'].includes(getRole());
}

function podeVerHistorico() {
  return ['administrador', 'portaria', 'operador', 'validacoes'].includes(getRole());
}

function podeVerPainelMaster() {
  return ['administrador'].includes(getRole());
}

function podeValidar() {
  return ['administrador', 'portaria', 'operador', 'validacoes'].includes(getRole());
}

// ============================================================
// UNIDADES (múltiplos portões/locais por cliente)
// ============================================================
function getUnidadeAtivaId() {
  const p = getPortaria();
  if (!p) return null;
  if (p.tipo === 'operador' || p.tipo === 'validacoes') {
    return p.unidade_id || null;
  }
  return unidadeAtivaId;
}

function filtrarPorUnidade(query) {
  const uid = getUnidadeAtivaId();
  if (!isAdministrador() && uid) {
    return query.eq('unidade_id', uid);
  }
  return query;
}

async function carregarUnidades() {
  const p = getPortaria();
  if (!p) return;

  if (p.tipo === 'administrador') {
    minhasUnidades = [];
    return;
  }

  try {
    const { data, error } = await supa.from('unidades').select('*').order('nome');
    if (error) throw error;
    minhasUnidades = data || [];
  } catch (e) {
    console.log('⚠️ Erro ao carregar unidades:', e.message);
    minhasUnidades = [];
  }

  if (p.tipo === 'operador' || p.tipo === 'validacoes') {
    unidadeAtivaId = p.unidade_id || null;
  } else {
    const salva = localStorage.getItem('unidade_ativa_id');
    if (salva && minhasUnidades.some(u => u.id === salva)) {
      unidadeAtivaId = salva;
    } else {
      unidadeAtivaId = minhasUnidades[0]?.id || null;
    }
  }

  atualizarUnidadeBar();
}

function atualizarUnidadeBar() {
  const p = getPortaria();
  const bar = document.getElementById('unidadeBar');
  const select = document.getElementById('selectUnidadeAtiva');
  const label = document.getElementById('unidadeAtivaLabel');
  if (!p || p.tipo === 'administrador') {
    bar.style.display = 'none';
    return;
  }

  if (p.tipo === 'portaria') {
    if (!minhasUnidades.length) {
      bar.style.display = 'flex';
      select.style.display = 'none';
      label.style.display = 'inline';
      label.textContent = 'Nenhuma unidade cadastrada — toque em 🏢 para criar';
      return;
    }
    bar.style.display = 'flex';
    label.style.display = 'none';
    select.style.display = 'inline-block';
    select.innerHTML = minhasUnidades.map(u => `<option value="${u.id}" ${u.id === unidadeAtivaId ? 'selected' : ''}>${u.nome}</option>`).join('');
  } else {
    const unidade = minhasUnidades.find(u => u.id === unidadeAtivaId);
    bar.style.display = 'flex';
    select.style.display = 'none';
    label.style.display = 'inline';
    label.textContent = unidade ? unidade.nome : 'Nenhuma unidade vinculada';
  }
}

function trocarUnidadeAtiva(id) {
  unidadeAtivaId = id;
  localStorage.setItem('unidade_ativa_id', id);
  renderLog();
  carregarDashboard();
  showToast('🏢 Unidade alterada', 2000);
}

let unidadesModalClienteId = null;
let unidadesModalLista = [];

async function abrirUnidadesModal(clienteId, clienteNome) {
  unidadesModalClienteId = clienteId || currentUser.id;
  const labelEl = document.getElementById('unidadesClienteNome');
  labelEl.dataset.nome = clienteNome || '';
  labelEl.textContent = clienteNome
    ? `Filiais/portões de "${clienteNome}"`
    : 'Filiais/portões desta portaria';
  document.getElementById('unidadesModal').classList.add('open');
  document.getElementById('novaUnidadeNome').value = '';

  try {
    const { data, error } = await supa
      .from('unidades')
      .select('*')
      .eq('cliente_id', unidadesModalClienteId)
      .order('nome');
    if (error) throw error;
    unidadesModalLista = data || [];
  } catch (e) {
    console.log('⚠️ Erro ao carregar unidades:', e.message);
    unidadesModalLista = [];
  }

  renderUnidadesList();
}

function closeUnidadesModal(e) {
  if (e.target === document.getElementById('unidadesModal')) {
    document.getElementById('unidadesModal').classList.remove('open');
  }
}

function renderUnidadesList() {
  const list = document.getElementById('unidadesList');
  if (!unidadesModalLista.length) {
    list.innerHTML = '<p style="text-align:center;color:var(--text3);padding:12px 0;">Nenhuma unidade cadastrada ainda</p>';
    return;
  }
  list.innerHTML = unidadesModalLista.map(u => `
    <div class="user-item">
      <div><strong>${u.nome}</strong></div>
      <div class="user-actions">
        <button class="danger" onclick="removerUnidade('${u.id}')" title="Remover">🗑️</button>
      </div>
    </div>
  `).join('');
}

async function salvarNovaUnidade() {
  const nome = document.getElementById('novaUnidadeNome').value.trim();
  const loadingDiv = document.getElementById('unidadesLoading');
  if (!nome) { showToast('⚠️ Digite o nome da unidade', 3000); return; }

  const btn = document.getElementById('btnNovaUnidade');
  btn.disabled = true;
  loadingDiv.textContent = 'Salvando...';

  try {
    const { error } = await supa.from('unidades').insert({
      cliente_id: unidadesModalClienteId,
      nome: nome
    });
    if (error) throw error;

    showToast('✅ Unidade criada!', 3000);
    document.getElementById('novaUnidadeNome').value = '';
    await abrirUnidadesModal(unidadesModalClienteId, document.getElementById('unidadesClienteNome').dataset.nome);
    if (unidadesModalClienteId === currentUser.id) {
      await carregarUnidades();
      atualizarUnidadeBar();
    }
  } catch (e) {
    showToast('Erro ao criar unidade: ' + e.message, 4000);
  } finally {
    btn.disabled = false;
    loadingDiv.textContent = '';
  }
}

async function removerUnidade(id) {
  if (!confirm('Remover esta unidade? O histórico de validações vinculado a ela deixará de aparecer.')) return;
  try {
    const { error } = await supa.from('unidades').delete().eq('id', id);
    if (error) throw error;
    showToast('Unidade removida', 3000);
    unidadesModalLista = unidadesModalLista.filter(u => u.id !== id);
    renderUnidadesList();
    if (unidadesModalClienteId === currentUser.id) {
      await carregarUnidades();
      atualizarUnidadeBar();
    }
  } catch (e) {
    showToast('Erro ao remover: ' + e.message, 4000);
  }
}

// ============================================================
// INICIAR APP
// ============================================================
async function iniciarApp() {
  showLoading('Carregando aplicação...');
  try {
    const p = getPortaria();
    if (!p) { 
      hideLoading();
      mostrarLogin();
      return; 
    }

    // Operações administrativas só devem ocorrer depois de uma sessão válida.
    if (p.tipo === 'administrador') {
      await criarPlanosPadrao();
    }
    await verificarTabelas();

    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('registerScreen').style.display = 'none';
    document.getElementById('mainApp').style.display = 'flex';
    
    document.body.className = 'role-' + p.tipo;
    
    const roleLabel = Utils.getRoleLabel(p.tipo);
    const roleIcon = Utils.getRoleIcon(p.tipo);
    document.getElementById('portariaNome').textContent = p.nome + ` · ${roleIcon} ${roleLabel}`;
    
    document.getElementById('btnInvite').style.display = podeConvidar() ? 'flex' : 'none';
    document.getElementById('btnUsers').style.display = podeVerUsuarios() ? 'flex' : 'none';
    document.getElementById('btnUnidades').style.display = isPortaria() ? 'flex' : 'none';

    await carregarUnidades();
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
      const pageId = btn.id.replace('nav-', '');
      if (pageId === 'master') {
        btn.style.display = podeVerPainelMaster() ? 'flex' : 'none';
      } else if (pageId === 'cadastro' || pageId === 'lista' || pageId === 'dashboard') {
        btn.style.display = ['administrador', 'portaria', 'operador'].includes(p.tipo) ? 'flex' : 'none';
      }
    });
    
    await carregarTodosMotoristas();
    await carregarPortarias();
    renderLista();
    setupInfiniteScroll();
    renderLog();
    carregarDashboard();
    
    if (p.tipo === 'administrador') {
      setTimeout(() => {
        if (document.getElementById('page-master').classList.contains('active')) {
          carregarPainelMaster();
        }
      }, 500);
    }
    
    hideLoading();
  } catch (e) { 
    hideLoading(); 
    showToast('Erro ao carregar', 3000);
    console.error(e);
  }
}

function showPage(id) {
  if (!podeAcessar(id)) {
    showToast('⚠️ Você não tem permissão para acessar esta página', 3000);
    return;
  }
  
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
  });
  
  document.querySelectorAll('.nav-btn').forEach(b => {
    b.classList.remove('active');
    b.setAttribute('aria-selected', 'false');
  });
  
  const targetPage = document.getElementById('page-' + id);
  if (targetPage) {
    targetPage.classList.add('active');
  }
  
  const navBtn = document.getElementById('nav-' + id);
  if (navBtn) {
    navBtn.classList.add('active');
    navBtn.setAttribute('aria-selected', 'true');
  }
  
  if (id !== 'scan') stopScan();
  if (id === 'lista') { 
    renderLista(); 
    setupInfiniteScroll(); 
  }
  if (id === 'log') renderLog();
  if (id === 'dashboard') { 
    carregarDashboard(); 
  }
  if (id === 'master') { 
    carregarPainelMaster(); 
  }
  if (id === 'cadastro') {
    document.getElementById('cadastroTitle').textContent = 'Novo motorista';
    document.getElementById('btnCadastrar').textContent = 'Cadastrar e gerar QR Code';
    document.getElementById('btnCadastrar').onclick = cadastrar;
    document.querySelectorAll('#page-cadastro .field input').forEach(inp => inp.value = '');
    document.getElementById('f-status').value = 'autorizado';
    fotoFile = null;
    document.getElementById('f-foto').value = '';
    document.getElementById('fotoPreview').innerHTML = `<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
  }
}

// ============================================================
