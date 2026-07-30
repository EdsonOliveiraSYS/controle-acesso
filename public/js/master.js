// PAINEL MASTER (APENAS ADMINISTRADOR)
// ============================================================

// ============================================================
// CARREGAR DADOS DO PAINEL MASTER
// ============================================================
async function carregarPainelMaster() {
  if (!isAdministrador()) {
    showToast('⚠️ Apenas o Administrador pode acessar este painel', 3000);
    return;
  }

  showLoading('Carregando painel administrativo...');
  
  try {
    console.log('🔄 Carregando painel administrativo...');
    
    const { data: portarias, error: pError } = await supa
      .from('portarias')
      .select('*')
      .order('criado_em', { ascending: false });
    
    if (pError) {
      console.error('❌ Erro ao carregar portarias:', pError);
      throw pError;
    }
    todasPortarias = portarias || [];
    console.log('✅ Portarias carregadas:', todasPortarias.length);

    const { data: assinaturas, error: aError } = await supa
      .from('assinaturas')
      .select('*')
      .order('data_vencimento', { ascending: true });
    
    if (aError) {
      if (aError.message.includes('relation "assinaturas" does not exist')) {
        console.warn('⚠️ Tabela assinaturas não existe');
        showToast('⚠️ Tabela assinaturas não existe. Execute o SQL no Supabase.', 5000);
        todasAssinaturas = [];
      } else {
        console.error('❌ Erro ao carregar assinaturas:', aError);
        throw aError;
      }
    } else {
      todasAssinaturas = assinaturas || [];
      console.log('✅ Assinaturas carregadas:', todasAssinaturas.length);
    }

    const { data: planos, error: planError } = await supa
      .from('planos')
      .select('*')
      .eq('ativo', true);
    
    if (planError) {
      if (planError.message.includes('relation "planos" does not exist')) {
        console.warn('⚠️ Tabela planos não existe');
        showToast('⚠️ Tabela planos não existe. Execute o SQL no Supabase.', 5000);
        planosDisponiveis = PLANOS_PADRAO;
      } else {
        console.error('❌ Erro ao carregar planos:', planError);
        throw planError;
      }
    } else {
      planosDisponiveis = (planos && planos.length > 0) ? planos : PLANOS_PADRAO;
      console.log('✅ Planos carregados:', planosDisponiveis.length);
    }

    atualizarEstatisticasMaster();
    renderizarGraficosMaster();
    renderizarListaPortariasMaster();
    
    hideLoading();
    console.log('✅ Painel administrativo carregado com sucesso!');
    
  } catch (e) {
    console.error('❌ Erro ao carregar painel administrativo:', e);
    showToast('Erro ao carregar painel: ' + e.message, 4000);
    hideLoading();
  }
}

// ============================================================
// ATUALIZAR ESTATÍSTICAS MASTER
// ============================================================
function atualizarEstatisticasMaster() {
  const total = todasPortarias.filter(p => p.tipo !== 'administrador').length;
  const ativas = todasAssinaturas.filter(a => a.status === 'ativa').length;
  const vencidas = todasAssinaturas.filter(a => a.status === 'vencida' || a.status === 'trial' || a.status === 'cancelada').length;
  
  let faturamento = 0;
  todasAssinaturas.forEach(a => {
    if (a.status === 'ativa' && a.valor_mensal) {
      faturamento += a.valor_mensal;
    }
  });

  document.getElementById('totalPortarias').textContent = total;
  document.getElementById('ativasCount').textContent = ativas;
  document.getElementById('vencidasCount').textContent = vencidas;
  document.getElementById('faturamentoTotal').textContent = 
    `R$ ${faturamento.toFixed(2)}`;
}

// ============================================================
// RENDERIZAR GRÁFICOS DO MASTER
// ============================================================
function renderizarGraficosMaster() {
  const planosCount = {};
  todasAssinaturas.forEach(a => {
    const plano = a.plano || 'basico';
    planosCount[plano] = (planosCount[plano] || 0) + 1;
  });
  
  const semPlano = todasPortarias.filter(p => p.tipo !== 'administrador' && !todasAssinaturas.some(a => a.portaria_id === p.id)).length;
  if (semPlano > 0) {
    planosCount['Sem plano'] = semPlano;
  }
  
  const planosLabels = Object.keys(planosCount);
  const planosData = Object.values(planosCount);
  
  destroyChart('planosMaster');
  const ctxPlanos = document.getElementById('chartPlanosMaster');
  if (ctxPlanos && planosLabels.length > 0) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const corTexto = isLight ? '#333' : '#8BB4C4';
    const cores = ['#40D4E0', '#3DD6B6', '#F0B84A', '#FF6B5B', '#8BB4C4'];
    
    chartInstances.planosMaster = new Chart(ctxPlanos, {
      type: 'doughnut',
      data: {
        labels: planosLabels,
        datasets: [{
          data: planosData,
          backgroundColor: cores.slice(0, planosLabels.length),
          borderWidth: 2,
          borderColor: isLight ? '#fff' : '#0E1F26',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: corTexto,
              font: { size: 9, family: 'Inter' },
              boxWidth: 10,
              padding: 6
            }
          }
        },
        cutout: '65%',
      }
    });
  }
  
  const statusCount = {
    'Ativa': 0,
    'Vencida': 0,
    'Trial': 0,
    'Cancelada': 0,
    'Sem assinatura': 0
  };
  
  todasPortarias.filter(p => p.tipo !== 'administrador').forEach(p => {
    const assinatura = todasAssinaturas.find(a => a.portaria_id === p.id);
    if (!assinatura) {
      statusCount['Sem assinatura']++;
    } else {
      const statusMap = {
        'ativa': 'Ativa',
        'vencida': 'Vencida',
        'trial': 'Trial',
        'cancelada': 'Cancelada'
      };
      statusCount[statusMap[assinatura.status] || 'Vencida']++;
    }
  });
  
  destroyChart('statusPortariasMaster');
  const ctxStatus = document.getElementById('chartStatusPortariasMaster');
  if (ctxStatus) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const corTexto = isLight ? '#333' : '#8BB4C4';
    const statusLabels = Object.keys(statusCount);
    const statusData = Object.values(statusCount);
    const coresStatus = ['#3DD6B6', '#FF6B5B', '#F0B84A', '#FF6B5B', '#8BB4C4'];
    
    chartInstances.statusPortariasMaster = new Chart(ctxStatus, {
      type: 'pie',
      data: {
        labels: statusLabels,
        datasets: [{
          data: statusData,
          backgroundColor: coresStatus.slice(0, statusLabels.length),
          borderWidth: 2,
          borderColor: isLight ? '#fff' : '#0E1F26',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: corTexto,
              font: { size: 9, family: 'Inter' },
              boxWidth: 10,
              padding: 6
            }
          }
        }
      }
    });
  }
  
  const faturamentoPlanos = {};
  todasAssinaturas.forEach(a => {
    if (a.status === 'ativa' && a.valor_mensal) {
      const plano = a.plano || 'basico';
      faturamentoPlanos[plano] = (faturamentoPlanos[plano] || 0) + a.valor_mensal;
    }
  });
  
  const planoFatLabels = Object.keys(faturamentoPlanos);
  const planoFatData = Object.values(faturamentoPlanos);
  
  destroyChart('faturamentoMaster');
  const ctxFat = document.getElementById('chartFaturamentoMaster');
  if (ctxFat && planoFatLabels.length > 0) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const corTexto = isLight ? '#333' : '#8BB4C4';
    const corGrid = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(26, 91, 110, 0.15)';
    
    chartInstances.faturamentoMaster = new Chart(ctxFat, {
      type: 'bar',
      data: {
        labels: planoFatLabels,
        datasets: [{
          label: 'Faturamento (R$)',
          data: planoFatData,
          backgroundColor: 'rgba(64, 212, 224, 0.7)',
          borderColor: 'rgba(64, 212, 224, 1)',
          borderWidth: 2,
          borderRadius: 4,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(context) {
                return `R$ ${context.parsed.y.toFixed(2)}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: corGrid },
            ticks: { color: corTexto, font: { size: 9 } }
          },
          y: {
            grid: { color: corGrid },
            ticks: { 
              color: corTexto, 
              font: { size: 9 },
              callback: function(value) {
                return 'R$ ' + value.toFixed(0);
              }
            },
            beginAtZero: true
          }
        }
      }
    });
  } else if (ctxFat) {
    ctxFat.parentNode.innerHTML = '<p style="color:var(--text3);font-size:13px;text-align:center;padding:20px 0;">Nenhum faturamento registrado</p>';
  }
  
  const meses = [];
  const mesCount = [];
  const hoje = new Date();
  
  for (let i = 5; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const mesLabel = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
    meses.push(mesLabel);
    
    const mesInicio = new Date(d.getFullYear(), d.getMonth(), 1);
    const mesFim = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    
    const count = todasAssinaturas.filter(a => {
      if (a.status !== 'ativa') return false;
      const dataVenc = new Date(a.data_vencimento);
      return dataVenc >= mesInicio && dataVenc <= mesFim;
    }).length;
    mesCount.push(count);
  }
  
  destroyChart('assinaturasMaster');
  const ctxAssinaturas = document.getElementById('chartAssinaturasMaster');
  if (ctxAssinaturas && meses.length > 0) {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const corTexto = isLight ? '#333' : '#8BB4C4';
    const corGrid = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(26, 91, 110, 0.15)';
    
    chartInstances.assinaturasMaster = new Chart(ctxAssinaturas, {
      type: 'line',
      data: {
        labels: meses,
        datasets: [{
          label: 'Assinaturas Ativas',
          data: mesCount,
          borderColor: 'rgba(61, 214, 182, 1)',
          backgroundColor: 'rgba(61, 214, 182, 0.1)',
          fill: true,
          tension: 0.4,
          pointBackgroundColor: 'rgba(61, 214, 182, 0.8)',
          pointRadius: 4,
          borderWidth: 2,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function(context) {
                return `${context.parsed.y} assinaturas ativas`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: corGrid },
            ticks: { color: corTexto, font: { size: 9 } }
          },
          y: {
            grid: { color: corGrid },
            ticks: { color: corTexto, font: { size: 9 }, stepSize: 1 },
            beginAtZero: true
          }
        }
      }
    });
  }
}

// ============================================================
// RENDERIZAR LISTA DE PORTARIAS
// ============================================================
function renderizarListaPortariasMaster() {
  console.log('🔍 renderizarListaPortariasMaster chamada');
  const div = document.getElementById('listaPortariasMaster');
  if (!div) {
    console.error('❌ Elemento listaPortariasMaster não encontrado');
    return;
  }
  
  const busca = document.getElementById('buscaPortaria')?.value?.toLowerCase() || '';
  const filtroStatus = document.getElementById('filtroStatusAssinatura')?.value || '';

  let portariasFiltradas = todasPortarias.filter(p => p.tipo !== 'administrador');

  if (busca) {
    portariasFiltradas = portariasFiltradas.filter(p => 
      p.nome.toLowerCase().includes(busca) || 
      (p.email || '').toLowerCase().includes(busca)
    );
  }

  if (filtroStatus) {
    portariasFiltradas = portariasFiltradas.filter(p => {
      const assinatura = todasAssinaturas.find(a => a.portaria_id === p.id);
      return assinatura?.status === filtroStatus;
    });
  }

  console.log('📋 Portarias filtradas:', portariasFiltradas.length);

  if (!portariasFiltradas.length) {
    div.innerHTML = `
      <div class="empty">
        <div style="font-size:40px;margin-bottom:12px;">🏢</div>
        <p>${busca ? 'Nenhuma portaria encontrada' : 'Nenhuma portaria cadastrada'}</p>
      </div>
    `;
    if (div._clickHandler) {
      div.removeEventListener('click', div._clickHandler);
      div._clickHandler = null;
    }
    return;
  }

  div.innerHTML = portariasFiltradas.map(p => {
    const assinatura = todasAssinaturas.find(a => a.portaria_id === p.id);
    const plano = planosDisponiveis.find(pl => pl.chave === assinatura?.plano);
    
    const statusLabel = {
      'ativa': '✅ Ativa',
      'vencida': '🔴 Vencida',
      'trial': '⚠️ Trial',
      'cancelada': '❌ Cancelada'
    }[assinatura?.status] || '❓ Sem assinatura';

    const statusClass = {
      'ativa': 'badge-green',
      'vencida': 'badge-red',
      'trial': 'badge-amber',
      'cancelada': 'badge-red'
    }[assinatura?.status] || '';

    const vencimento = assinatura?.data_vencimento 
      ? new Date(assinatura.data_vencimento).toLocaleDateString('pt-BR')
      : '—';

    const valor = assinatura?.valor_mensal ? `R$ ${assinatura.valor_mensal.toFixed(2)}` : '—';

    const roleIcon = Utils.getRoleIcon(p.tipo);
    const roleLabel = Utils.getRoleLabel(p.tipo);

    return `
      <div class="portaria-card" data-portaria-id="${Utils.escapeHtml(p.id)}">
        <div class="info">
          <div class="nome">🏢 ${Utils.escapeHtml(p.nome)}</div>
          <div class="email">${Utils.escapeHtml(p.email || 'Sem email')} · ${roleIcon} ${Utils.escapeHtml(roleLabel)}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:11px;color:#8BB4C4;">${Utils.escapeHtml(plano?.nome || 'Sem plano')}</span>
          <span style="font-size:11px;color:#8BB4C4;">${valor}</span>
          <span style="font-size:11px;color:#8BB4C4;">📅 ${vencimento}</span>
          <span class="badge ${statusClass}">${statusLabel}</span>
        </div>
        <div class="actions">
          <button class="action-btn" data-action="detalhes" title="Ver detalhes">👁️</button>
          <button class="action-btn" data-action="assinatura" title="Gerenciar assinatura">💳</button>
          <button class="action-btn" data-action="editar" title="Editar portaria">✏️</button>
          <button class="action-btn" data-action="bloquear" title="${assinatura?.status === 'vencida' || assinatura?.status === 'cancelada' ? '🔓 Desbloquear' : '🔒 Bloquear'}">
            ${assinatura?.status === 'vencida' || assinatura?.status === 'cancelada' ? '🔓' : '🔒'}
          </button>
          <button class="action-btn danger" data-action="excluir" title="Excluir portaria">🗑️</button>
        </div>
      </div>
    `;
  }).join('');

  if (div._clickHandler) {
    div.removeEventListener('click', div._clickHandler);
    console.log('🔄 Listener antigo removido');
  }
  
  div._clickHandler = function(e) {
    const btn = e.target.closest('.action-btn');
    if (!btn) return;
    
    const card = btn.closest('.portaria-card');
    if (!card) {
      console.log('⚠️ Card não encontrado');
      return;
    }
    
    const portariaId = card.dataset.portariaId;
    if (!portariaId) {
      console.error('❌ ID da portaria não encontrado');
      showToast('Erro: ID da portaria não encontrado', 3000);
      return;
    }
    
    const action = btn.dataset.action;
    console.log(`🎯 Ação: ${action}, Portaria: ${portariaId}`);
    
    e.stopPropagation();
    e.preventDefault();
    
    switch(action) {
      case 'detalhes':
        verDetalhesPortaria(portariaId);
        break;
      case 'assinatura':
        abrirGerenciarAssinatura(portariaId);
        break;
      case 'editar':
        abrirEditarPortaria(portariaId);
        break;
      case 'bloquear':
        toggleBloqueioPortaria(portariaId);
        break;
      case 'excluir':
        excluirPortaria(portariaId);
        break;
      default:
        console.log('❓ Ação desconhecida:', action);
        showToast('Ação desconhecida: ' + action, 2000);
    }
  };
  
  div.addEventListener('click', div._clickHandler);
  console.log('✅ Event listener adicionado ao container');
}

// ============================================================
// FUNÇÕES DE MODAL - ADMINISTRADOR
// ============================================================
function criarModal(html) {
  const existing = document.querySelector('.modal-overlay');
  if (existing) existing.remove();
  
  const div = document.createElement('div');
  div.innerHTML = html;
  const modal = div.firstElementChild;
  document.body.appendChild(modal);
  
  modal.addEventListener('click', function(e) {
    if (e.target === this) this.remove();
  });
  
  return modal;
}

function fecharModal() {
  document.querySelector('.modal-overlay')?.remove();
}

function verDetalhesPortaria(portariaId) {
  console.log('👁️ verDetalhesPortaria chamado para:', portariaId);
  const portaria = todasPortarias.find(p => p.id === portariaId);
  if (!portaria) {
    showToast('Portaria não encontrada', 3000);
    return;
  }
  
  const assinatura = todasAssinaturas.find(a => a.portaria_id === portariaId);
  const plano = planosDisponiveis.find(p => p.chave === assinatura?.plano);

  const statusLabel = {
    'ativa': '✅ Ativa',
    'vencida': '🔴 Vencida',
    'trial': '⚠️ Trial',
    'cancelada': '❌ Cancelada'
  }[assinatura?.status] || '❓ Desconhecido';

  const roleIcon = Utils.getRoleIcon(portaria.tipo);
  const roleLabel = Utils.getRoleLabel(portaria.tipo);

  const html = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="handle"></div>
        <h3>🏢 ${Utils.escapeHtml(portaria.nome)}</h3>
        <p class="sub">${Utils.escapeHtml(portaria.email || 'Sem email')} · ${roleIcon} ${Utils.escapeHtml(roleLabel)}</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:16px 0;">
          <div style="background:var(--bg3);padding:12px;border-radius:8px;"><div style="font-size:10px;color:#8BB4C4;">Status</div><div style="font-weight:600;">${statusLabel}</div></div>
          <div style="background:var(--bg3);padding:12px;border-radius:8px;"><div style="font-size:10px;color:#8BB4C4;">Plano</div><div style="font-weight:600;">${Utils.escapeHtml(plano?.nome || '—')}</div></div>
          <div style="background:var(--bg3);padding:12px;border-radius:8px;"><div style="font-size:10px;color:#8BB4C4;">Vencimento</div><div style="font-weight:600;">${assinatura?.data_vencimento ? new Date(assinatura.data_vencimento).toLocaleDateString('pt-BR') : '—'}</div></div>
          <div style="background:var(--bg3);padding:12px;border-radius:8px;"><div style="font-size:10px;color:#8BB4C4;">Valor</div><div style="font-weight:600;">R$ ${(assinatura?.valor_mensal || 0).toFixed(2)}</div></div>
        </div>
        <div style="background:var(--bg3);padding:12px;border-radius:8px;margin-bottom:16px;">
          <div style="font-size:10px;color:#8BB4C4;">Limite de Operadores</div>
          <div style="font-weight:600;">${plano?.max_operadores || 3}</div>
        </div>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Fechar</button>
      </div>
    </div>
  `;

  criarModal(html);
}

function abrirGerenciarAssinatura(portariaId) {
  console.log('💳 abrirGerenciarAssinatura chamado para:', portariaId);
  const portaria = todasPortarias.find(p => p.id === portariaId);
  if (!portaria) {
    showToast('Portaria não encontrada', 3000);
    return;
  }

  const assinatura = todasAssinaturas.find(a => a.portaria_id === portariaId);

  const html = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="handle"></div>
        <h3>💳 Gerenciar Assinatura</h3>
        <p class="sub">${Utils.escapeHtml(portaria.nome)}</p>
        
        <div class="field">
          <label>STATUS ATUAL</label>
          <div style="padding:10px 12px;background:var(--bg3);border-radius:8px;font-weight:600;">
            ${assinatura ? (assinatura.status === 'ativa' ? '✅ Ativa' : assinatura.status === 'vencida' ? '🔴 Vencida' : assinatura.status === 'trial' ? '⚠️ Trial' : '❌ Cancelada') : 'Sem assinatura'}
          </div>
        </div>

        <div class="field">
          <label>PLANO</label>
          <select id="selectPlano">
            ${planosDisponiveis.map(p => `
              <option value="${Utils.escapeHtml(p.chave)}" ${assinatura?.plano === p.chave ? 'selected' : ''}>
                ${Utils.escapeHtml(p.nome)} - R$ ${Number(p.valor_mensal).toFixed(2)}/mês (${Number(p.max_operadores)} operadores)
              </option>
            `).join('')}
            <option value="trial" ${assinatura?.plano === 'trial' ? 'selected' : ''}>Trial - R$ 0,00/mês</option>
          </select>
        </div>

        <div class="field">
          <label>DATA DE VENCIMENTO</label>
          <input type="date" id="inputVencimento" value="${assinatura?.data_vencimento?.split('T')[0] || ''}">
        </div>

        <button class="btn btn-primary" onclick="salvarAssinatura('${portariaId}')">💾 Salvar</button>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
      </div>
    </div>
  `;

  criarModal(html);
}

async function salvarAssinatura(portariaId) {
  const plano = document.getElementById('selectPlano').value;
  const vencimento = document.getElementById('inputVencimento').value;
  
  if (!vencimento) {
    showToast('⚠️ Selecione uma data de vencimento', 3000);
    return;
  }

  const planoData = planosDisponiveis.find(p => p.chave === plano);
  
  try {
    showLoading('Salvando assinatura...');
    
    const { data: existing, error: checkError } = await supa
      .from('assinaturas')
      .select('id')
      .eq('portaria_id', portariaId)
      .maybeSingle();

    if (checkError && !checkError.message.includes('relation "assinaturas" does not exist')) {
      throw checkError;
    }

    const dataVencimento = new Date(vencimento).toISOString();
    
    if (existing) {
      const { error } = await supa
        .from('assinaturas')
        .update({
          plano: plano,
          status: 'ativa',
          data_vencimento: dataVencimento,
          valor_mensal: planoData?.valor_mensal || 0,
          updated_at: new Date().toISOString()
        })
        .eq('portaria_id', portariaId);
      if (error) throw error;
    } else {
      const { error } = await supa
        .from('assinaturas')
        .insert({
          portaria_id: portariaId,
          plano: plano,
          status: 'ativa',
          data_vencimento: dataVencimento,
          valor_mensal: planoData?.valor_mensal || 0
        });
      if (error) throw error;
    }

    showToast('✅ Assinatura salva com sucesso!', 3000);
    fecharModal();
    await carregarPainelMaster();

  } catch (e) {
    console.error('❌ Erro ao salvar assinatura:', e);
    showToast('Erro: ' + e.message, 3000);
  } finally {
    hideLoading();
  }
}

async function toggleBloqueioPortaria(portariaId) {
  console.log('🔒 toggleBloqueioPortaria chamado para:', portariaId);
  const portaria = todasPortarias.find(p => p.id === portariaId);
  if (!portaria) {
    showToast('Portaria não encontrada', 3000);
    return;
  }
  
  const assinatura = todasAssinaturas.find(a => a.portaria_id === portariaId);
  const isBloqueado = assinatura?.status === 'vencida' || assinatura?.status === 'cancelada';

  const confirmMsg = isBloqueado 
    ? `Deseja DESBLOQUEAR a portaria "${portaria.nome}"?` 
    : `Deseja BLOQUEAR a portaria "${portaria.nome}"? Isso impedirá o acesso.`;

  if (!confirm(confirmMsg)) return;

  try {
    showLoading(isBloqueado ? 'Desbloqueando...' : 'Bloqueando...');
    
    const novoStatus = isBloqueado ? 'ativa' : 'vencida';
    
    const { error } = await supa
      .from('assinaturas')
      .update({
        status: novoStatus,
        updated_at: new Date().toISOString()
      })
      .eq('portaria_id', portariaId);

    if (error) {
      if (error.message.includes('relation "assinaturas" does not exist')) {
        showToast('⚠️ Tabela de assinaturas não configurada.', 5000);
        hideLoading();
        return;
      }
      throw error;
    }

    showToast(isBloqueado ? '✅ Portaria desbloqueada' : '🔒 Portaria bloqueada', 3000);
    await carregarPainelMaster();

  } catch (e) {
    console.error('❌ Erro ao bloquear/desbloquear:', e);
    showToast('Erro: ' + e.message, 4000);
    hideLoading();
  }
}

// ============================================================
// EXCLUIR PORTARIA - CORRIGIDO
// ============================================================
async function excluirPortaria(portariaId) {
  console.log('🗑️ excluirPortaria chamado para:', portariaId);
  
  const portaria = todasPortarias.find(p => p.id === portariaId);
  if (!portaria) {
    showToast('Portaria não encontrada', 3000);
    return;
  }
  
  if (portaria.tipo === 'administrador') {
    showToast('⚠️ Não é possível excluir o Administrador', 3000);
    return;
  }
  
  if (!confirm(`Excluir a portaria "${portaria.nome}"?\n\nIsso removerá:\n- Histórico de validações\n- Motoristas cadastrados\n- Convites\n- Assinatura\n\nTem certeza?`)) return;

  try {
    showLoading('Excluindo portaria e dados relacionados...');
    
    // 1. Deletar validações
    try {
      await supa.from('validacoes').delete().eq('portaria_id', portariaId);
      console.log('✅ Validações excluídas');
    } catch (e) {
      console.warn('⚠️ Erro ao excluir validações:', e.message);
    }

    // 2. Deletar convites
    try {
      await supa.from('convites').delete().eq('portaria_id', portariaId);
      console.log('✅ Convites excluídos');
    } catch (e) {
      console.warn('⚠️ Erro ao excluir convites:', e.message);
    }

    // 3. Deletar motoristas
    try {
      await supa.from('motoristas').delete().eq('portaria_id', portariaId);
      console.log('✅ Motoristas excluídos');
    } catch (e) {
      console.warn('⚠️ Erro ao excluir motoristas:', e.message);
    }

    // 4. Deletar assinatura
    try {
      await supa.from('assinaturas').delete().eq('portaria_id', portariaId);
      console.log('✅ Assinatura excluída');
    } catch (e) {
      console.warn('⚠️ Erro ao excluir assinatura:', e.message);
    }

    // 5. Deletar a portaria
    const { error: portariaError } = await supa
      .from('portarias')
      .delete()
      .eq('id', portariaId);
    
    if (portariaError) {
      console.error('❌ Erro ao excluir portaria:', portariaError);
      throw portariaError;
    }

    console.log('✅ Portaria excluída com sucesso!');
    showToast(`🗑️ Portaria "${portaria.nome}" excluída com sucesso!`, 3000);
    
    // 6. Atualizar a lista
    todasPortarias = todasPortarias.filter(p => p.id !== portariaId);
    renderizarListaPortariasMaster();
    atualizarEstatisticasMaster();

  } catch (e) {
    console.error('❌ Erro ao excluir:', e);
    showToast('Erro ao excluir: ' + e.message, 4000);
  } finally {
    hideLoading();
  }
}

function abrirEditarPortaria(portariaId) {
  console.log('✏️ abrirEditarPortaria chamado para:', portariaId);
  const portaria = todasPortarias.find(p => p.id === portariaId);
  if (!portaria) {
    showToast('Portaria não encontrada', 3000);
    return;
  }

  const assinatura = todasAssinaturas.find(a => a.portaria_id === portariaId);
  const plano = planosDisponiveis.find(p => p.chave === assinatura?.plano);

  const html = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="handle"></div>
        <h3>✏️ Editar Portaria</h3>
        <p class="sub">Altere as informações da portaria</p>
        
        <div class="field">
          <label>NOME *</label>
          <input type="text" id="editPortariaNome" value="${Utils.escapeHtml(portaria.nome)}">
        </div>

        <div class="field">
          <label>EMAIL</label>
          <input type="email" id="editPortariaEmail" value="${Utils.escapeHtml(portaria.email || '')}">
        </div>

        <div class="field">
          <label>TIPO</label>
          <select id="editPortariaTipo">
            <option value="portaria" ${portaria.tipo === 'portaria' ? 'selected' : ''}>🛠️ Portaria</option>
            <option value="operador" ${portaria.tipo === 'operador' ? 'selected' : ''}>🚦 Operador</option>
            <option value="validacoes" ${portaria.tipo === 'validacoes' ? 'selected' : ''}>👁️ Validações</option>
          </select>
        </div>

        <div class="field">
          <label>PLANO</label>
          <select id="editPortariaPlano">
            ${planosDisponiveis.map(p => `
              <option value="${Utils.escapeHtml(p.chave)}" ${assinatura?.plano === p.chave ? 'selected' : ''}>
                ${Utils.escapeHtml(p.nome)} - R$ ${Number(p.valor_mensal).toFixed(2)}/mês
              </option>
            `).join('')}
            <option value="trial" ${assinatura?.plano === 'trial' ? 'selected' : ''}>Trial - R$ 0,00/mês</option>
          </select>
        </div>

        <div class="field">
          <label>VENCIMENTO</label>
          <input type="date" id="editPortariaVencimento" value="${assinatura?.data_vencimento?.split('T')[0] || ''}">
        </div>

        <div class="field">
          <label>STATUS</label>
          <select id="editPortariaStatus">
            <option value="ativa" ${assinatura?.status === 'ativa' ? 'selected' : ''}>✅ Ativa</option>
            <option value="vencida" ${assinatura?.status === 'vencida' ? 'selected' : ''}>🔴 Vencida</option>
            <option value="trial" ${assinatura?.status === 'trial' ? 'selected' : ''}>⚠️ Trial</option>
            <option value="cancelada" ${assinatura?.status === 'cancelada' ? 'selected' : ''}>❌ Cancelada</option>
          </select>
        </div>

        <button class="btn btn-primary" onclick="salvarEdicaoPortaria('${portariaId}')">💾 Salvar</button>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove(); abrirUnidadesModal('${portariaId}', '${(portaria.nome || '').replace(/'/g, "\\'")}')">🏢 Gerenciar Unidades</button>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
      </div>
    </div>
  `;

  criarModal(html);
}

async function salvarEdicaoPortaria(portariaId) {
  const nome = document.getElementById('editPortariaNome').value.trim();
  const email = document.getElementById('editPortariaEmail').value.trim();
  const tipo = document.getElementById('editPortariaTipo').value;
  const plano = document.getElementById('editPortariaPlano').value;
  const vencimento = document.getElementById('editPortariaVencimento').value;
  const status = document.getElementById('editPortariaStatus').value;

  if (!nome) {
    showToast('⚠️ O nome da portaria é obrigatório', 3000);
    return;
  }

  try {
    showLoading('Salvando alterações...');

    await supa.from('portarias').update({ nome, email, tipo }).eq('id', portariaId);

    const planoData = planosDisponiveis.find(p => p.chave === plano);
    const dataVencimento = vencimento ? new Date(vencimento).toISOString() : new Date(Date.now() + 30*24*60*60*1000).toISOString();

    const { data: existing } = await supa
      .from('assinaturas')
      .select('id')
      .eq('portaria_id', portariaId)
      .maybeSingle();

    if (existing) {
      await supa
        .from('assinaturas')
        .update({
          plano, status,
          data_vencimento: dataVencimento,
          valor_mensal: planoData?.valor_mensal || 0,
          updated_at: new Date().toISOString()
        })
        .eq('portaria_id', portariaId);
    } else {
      await supa
        .from('assinaturas')
        .insert({
          portaria_id: portariaId,
          plano, status,
          data_vencimento: dataVencimento,
          valor_mensal: planoData?.valor_mensal || 0
        });
    }

    showToast('✅ Portaria atualizada com sucesso!', 3000);
    fecharModal();
    await carregarPainelMaster();

  } catch (e) {
    showToast('Erro: ' + e.message, 3000);
  } finally {
    hideLoading();
  }
}

function openAdicionarPortariaModal() {
  const html = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="handle"></div>
        <h3>🏢 Nova Portaria</h3>
        <p class="sub">Crie uma nova portaria no sistema</p>
        
        <div class="field">
          <label>NOME DA PORTARIA *</label>
          <input type="text" id="novaPortariaNome" placeholder="Ex: Portaria Centro">
        </div>

        <div class="field">
          <label>EMAIL DO RESPONSÁVEL *</label>
          <input type="email" id="novaPortariaEmail" placeholder="responsavel@portaria.com">
          <div class="hint">O responsável receberá um convite por email</div>
        </div>

        <div class="field">
          <label>TIPO DE USUÁRIO</label>
          <select id="novaPortariaTipo">
            <option value="portaria">🛠️ Portaria (gestor)</option>
            <option value="operador">🚦 Operador</option>
            <option value="validacoes">👁️ Validações</option>
          </select>
        </div>

        <div class="field">
          <label>PLANO INICIAL</label>
          <select id="novaPortariaPlano">
            ${planosDisponiveis.map(p => `
              <option value="${Utils.escapeHtml(p.chave)}">${Utils.escapeHtml(p.nome)} - R$ ${Number(p.valor_mensal).toFixed(2)}/mês (${Number(p.max_operadores)} operadores)</option>
            `).join('')}
            <option value="trial">Trial - R$ 0,00/mês (7 dias)</option>
          </select>
        </div>

        <div class="field">
          <label>DATA DE VENCIMENTO</label>
          <input type="date" id="novaPortariaVencimento">
          <div class="hint">Deixe em branco para 30 dias a partir de hoje</div>
        </div>

        <button class="btn btn-primary" onclick="criarPortaria()">🏢 Criar Portaria</button>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
      </div>
    </div>
  `;

  criarModal(html);
}

// ============================================================
// CRIAR PORTARIA
// ============================================================
async function criarPortaria() {
  const nome = document.getElementById('novaPortariaNome').value.trim();
  const email = document.getElementById('novaPortariaEmail').value.trim();
  const tipo = document.getElementById('novaPortariaTipo').value;
  const plano = document.getElementById('novaPortariaPlano').value;
  const vencimento = document.getElementById('novaPortariaVencimento').value;

  if (!nome || !email) {
    showToast('⚠️ Preencha Nome e Email', 3000);
    return;
  }

  if (!email.includes('@')) {
    showToast('⚠️ Email inválido', 3000);
    return;
  }

  const portaria = getPortaria();
  if (!isAdministrador()) {
    showToast('⚠️ Apenas o Administrador pode criar portarias', 3000);
    return;
  }

  try {
    showLoading('Criando portaria...');

    const { data: existing } = await supa
      .from('portarias')
      .select('id')
      .eq('email', email)
      .maybeSingle();

    if (existing) {
      throw new Error('Este email já está cadastrado como portaria');
    }

    const userId = Utils.generateUUID();
    console.log('📋 UUID gerado:', userId);

    const { data: portariaData, error: portariaError } = await supa
      .from('portarias')
      .insert({
        id: userId,
        nome: nome,
        email: email,
        tipo: tipo,
        plano: plano,
        codigo: 'PORT_' + Math.random().toString(36).substring(2, 8).toUpperCase(),
        portaria_id: portaria.id
      })
      .select()
      .single();

    if (portariaError) {
      console.error('❌ Erro ao criar portaria:', portariaError);
      throw portariaError;
    }

    console.log('✅ Portaria criada:', portariaData);

    const planoData = planosDisponiveis.find(p => p.chave === plano);
    const dataVencimento = vencimento ? new Date(vencimento).toISOString() : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    try {
      await supa.from('assinaturas').insert({
        portaria_id: portariaData.id,
        plano: plano,
        status: 'ativa',
        data_vencimento: dataVencimento,
        valor_mensal: planoData?.valor_mensal || 0
      });
      console.log('✅ Assinatura criada');
    } catch (e) {
      console.warn('Erro ao criar assinatura:', e.message);
    }

    // Envia o convite por email
    try {
      const codigoConvite = 'CONV_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      
      await supa.from('convites').insert({
        email: email,
        nome: nome,
        role: tipo,
        portaria_id: portariaData.id,
        portaria_nome: nome,
        codigo: codigoConvite,
        criado_por: portaria.id,
        status: 'pendente',
        expira_em: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });

      const linkConvite = `${window.location.origin}${window.location.pathname}?convite=${codigoConvite}`;
      const assunto = `Convite PortariaPro - ${nome}`;
      const corpo = 
        `Olá ${nome},\n\n` +
        `Você foi convidado para se cadastrar na portaria "${nome}" como ${Utils.getRoleLabel(tipo)}.\n\n` +
        `🔗 Clique no link para criar sua conta: ${linkConvite}\n\n` +
        `O link expira em 7 dias.\n\n` +
        `Após criar sua conta, você poderá acessar o sistema com seu email e senha.\n\n` +
        `Att,\nPortariaPro`;

      window.open(`mailto:${email}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`, '_blank');
      
      showToast(`✅ Portaria "${nome}" criada! Convite enviado para ${email}`, 5000);
      
    } catch (e) {
      console.warn('Erro ao enviar convite:', e.message);
      
      const codigoConvite = 'CONV_' + Math.random().toString(36).substring(2, 10).toUpperCase();
      
      await supa.from('convites').insert({
        email: email,
        nome: nome,
        role: tipo,
        portaria_id: portariaData.id,
        portaria_nome: nome,
        codigo: codigoConvite,
        criado_por: portaria.id,
        status: 'pendente',
        expira_em: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
      });
      
      const linkConvite = `${window.location.origin}${window.location.pathname}?convite=${codigoConvite}`;
      
      showToast(`✅ Portaria "${nome}" criada! Convite: ${linkConvite}`, 8000);
    }

    fecharModal();
    await carregarPainelMaster();

  } catch (e) {
    console.error('❌ Erro:', e);
    showToast('Erro: ' + e.message, 4000);
  } finally {
    hideLoading();
  }
}

function openPlanoModal() {
  const html = `
    <div class="modal-overlay">
      <div class="modal-content">
        <div class="handle"></div>
        <h3>➕ Novo Plano</h3>
        <p class="sub">Crie um novo plano de assinatura</p>
        
        <div class="field">
          <label>NOME DO PLANO *</label>
          <input type="text" id="planoNome" placeholder="Ex: Básico">
        </div>

        <div class="field">
          <label>CHAVE (identificador único) *</label>
          <input type="text" id="planoChave" placeholder="Ex: basico">
          <div class="hint">Use letras minúsculas, sem espaços</div>
        </div>

        <div class="field">
          <label>DESCRIÇÃO</label>
          <input type="text" id="planoDescricao" placeholder="Ex: 1 portaria e até 3 operadores">
        </div>

        <div class="field">
          <label>VALOR MENSAL (R$) *</label>
          <input type="number" id="planoValor" placeholder="149.00" step="0.01">
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
          <div class="field" style="margin-bottom:0;">
            <label>MÁX. PORTARIAS</label>
            <input type="number" id="planoMaxPortarias" value="1">
          </div>
          <div class="field" style="margin-bottom:0;">
            <label>MÁX. OPERADORES</label>
            <input type="number" id="planoMaxOperadores" value="3">
          </div>
        </div>

        <div style="display:flex;gap:12px;margin:12px 0;">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:#8BB4C4;">
            <input type="checkbox" id="planoSuporte"> Suporte Prioritário
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;color:#8BB4C4;">
            <input type="checkbox" id="planoRelatorios"> Relatórios Avançados
          </label>
        </div>

        <button class="btn btn-primary" onclick="salvarPlano()">💾 Salvar Plano</button>
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Cancelar</button>
      </div>
    </div>
  `;

  criarModal(html);
}

async function salvarPlano() {
  const nome = document.getElementById('planoNome').value.trim();
  const chave = document.getElementById('planoChave').value.trim().toLowerCase();
  const descricao = document.getElementById('planoDescricao').value.trim();
  const valor = parseFloat(document.getElementById('planoValor').value) || 0;
  const maxPortarias = parseInt(document.getElementById('planoMaxPortarias').value) || 1;
  const maxOperadores = parseInt(document.getElementById('planoMaxOperadores').value) || 3;
  const suporte = document.getElementById('planoSuporte').checked;
  const relatorios = document.getElementById('planoRelatorios').checked;

  if (!nome || !chave) {
    showToast('⚠️ Preencha Nome e Chave do plano', 3000);
    return;
  }

  if (!/^[a-z0-9_]+$/.test(chave)) {
    showToast('⚠️ Chave deve conter apenas letras minúsculas, números e _', 3000);
    return;
  }

  try {
    showLoading('Salvando plano...');
    
    console.log('📋 Salvando plano:', { nome, chave, descricao, valor, maxPortarias, maxOperadores, suporte, relatorios });
    
    const { data, error } = await supa
      .from('planos')
      .insert({
        nome: nome,
        chave: chave,
        descricao: descricao,
        valor_mensal: valor,
        max_portarias: maxPortarias,
        max_operadores: maxOperadores,
        possui_suporte: suporte,
        possui_relatorios: relatorios,
        ativo: true
      })
      .select();

    if (error) {
      console.error('❌ Erro ao criar plano:', error);
      if (error.message.includes('duplicate')) {
        throw new Error('Já existe um plano com esta chave');
      }
      if (error.message.includes('row-level security')) {
        throw new Error('Permissão negada pela política de segurança (RLS) da tabela "planos". Crie uma policy que permita esta operação para o usuário master em vez de desabilitar o RLS.');
      }
      throw error;
    }

    console.log('✅ Plano criado:', data);

    if (data && data.length > 0) {
      planosDisponiveis = planosDisponiveis.filter(p => p.chave !== chave);
      planosDisponiveis.push(data[0]);
    }

    showToast('✅ Plano criado com sucesso!', 3000);
    fecharModal();
    await carregarPainelMaster();

  } catch (e) {
    console.error('❌ Erro:', e);
    showToast('Erro: ' + e.message, 4000);
  } finally {
    hideLoading();
  }
}

// ============================================================
// START
// ============================================================
window.addEventListener('online', () => showToast('Conexão restaurada ✓', 1500));
window.addEventListener('offline', () => showToast('Sem conexão com a internet ⚠', 3000));

document.addEventListener('DOMContentLoaded', function() {
  const btnTheme = document.getElementById('btnTheme');
  if (btnTheme) {
    btnTheme.addEventListener('click', alternarTema);
  }

  const btnInvite = document.getElementById('btnInvite');
  if (btnInvite) {
    btnInvite.addEventListener('click', function() {
      if (podeConvidar()) {
        const selectUnidade = document.getElementById('inviteUnidade');
        selectUnidade.innerHTML = minhasUnidades.map(u => `<option value="${Utils.escapeHtml(u.id)}">${Utils.escapeHtml(u.nome)}</option>`).join('');
        atualizarCampoUnidadeConvite();
        document.getElementById('inviteModal').classList.add('open');
      } else {
        showToast('⚠️ Você não tem permissão para convidar', 3000);
      }
    });
  }

  const btnUsers = document.getElementById('btnUsers');
  if (btnUsers) {
    btnUsers.addEventListener('click', function() {
      if (podeVerUsuarios()) {
        abrirListaUsuarios();
      } else {
        showToast('⚠️ Você não tem permissão para ver usuários', 3000);
      }
    });
  }

  const btnUnidades = document.getElementById('btnUnidades');
  if (btnUnidades) {
    btnUnidades.addEventListener('click', function() {
      if (isPortaria() || isAdministrador()) {
        abrirUnidadesModal();
      } else {
        showToast('⚠️ Você não tem permissão para gerenciar unidades', 3000);
      }
    });
  }
});

(async function start() {
  carregarTema();
  
  if (!initSupabase()) return;

  supa.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      modoRecuperacaoSenha = true;
      mostrarNovaSenhaScreen();
    }
  });

  await new Promise(r => setTimeout(r, 500));
  
  await processarConvite();
  
  const logado = await verificarSessao();
  if (!logado && !modoRecuperacaoSenha) {
    mostrarLogin();
  }
})();
