// FUNÇÕES DE RELATÓRIOS
// ============================================================
async function exportarLogCSV() {
  if (!Utils.isOnline()) { showToast('Sem conexão'); return; }
  try {
    showLoading('Gerando CSV do histórico...');
    const portaria = getPortaria();
    if (!portaria) throw new Error('Sessão expirada');
    
    let query = supa.from('validacoes').select('*').order('dt', { ascending: false });
    query = filtrarPorUnidade(query);
    
    const { data, error } = await query;
    if (error) throw error;
    if (!data || !data.length) {
      showToast('Nenhum registro para exportar', 3000);
      hideLoading();
      return;
    }
    
    let csv = 'Data,Horário,Motorista,Placa,Empresa,Tipo,Status,Tempo de Permanência,Portaria\n';
    const permanencias = calcularTemposPermanencia(data);
    data.forEach(item => {
      const dt = new Date(item.dt);
      const dataStr = dt.toLocaleDateString('pt-BR');
      const horaStr = dt.toLocaleTimeString('pt-BR');
      const status = item.ok ? 'Autorizado' : 'Negado';
      const tipo = item.tipo || '—';
      const permanencia = permanencias.has(item) ? formatarDuracao(permanencias.get(item)) : '';
      csv += `"${dataStr}","${horaStr}","${item.motorista_nome || '—'}","${item.motorista_placa || '—'}","${item.motorista_empresa || '—'}","${tipo}","${status}","${permanencia}","${item.portaria_nome || '—'}"\n`;
    });
    
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `historico_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    
    showToast('✅ CSV exportado com sucesso!', 3000);
    hideLoading();
  } catch (e) {
    console.error('❌ Erro ao exportar CSV:', e);
    showToast('Erro ao exportar: ' + e.message, 4000);
    hideLoading();
  }
}

async function exportarLogPDF() {
  if (!Utils.isOnline()) { showToast('Sem conexão'); return; }
  try {
    showLoading('Gerando PDF do histórico...');
    const portaria = getPortaria();
    if (!portaria) throw new Error('Sessão expirada');
    
    let query = supa.from('validacoes').select('*').order('dt', { ascending: false }).limit(500);
    query = filtrarPorUnidade(query);
    
    const { data, error } = await query;
    if (error) throw error;
    if (!data || !data.length) {
      showToast('Nenhum registro para exportar', 3000);
      hideLoading();
      return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF('landscape', 'mm', 'a4');
    
    doc.setFontSize(16);
    doc.text('Histórico de Validações - PortariaPro', 14, 20);
    doc.setFontSize(10);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 28);
    
    const headers = [['Data', 'Hora', 'Motorista', 'Placa', 'Empresa', 'Tipo', 'Status', 'Permanência', 'Portaria']];
    const permanencias = calcularTemposPermanencia(data);
    const rows = data.slice(0, 100).map(item => {
      const dt = new Date(item.dt);
      const permanencia = permanencias.has(item) ? formatarDuracao(permanencias.get(item)) : '';
      return [
        dt.toLocaleDateString('pt-BR'),
        dt.toLocaleTimeString('pt-BR'),
        item.motorista_nome || '—',
        item.motorista_placa || '—',
        item.motorista_empresa || '—',
        item.tipo || '—',
        item.ok ? 'Autorizado' : 'Negado',
        permanencia || '—',
        item.portaria_nome || '—'
      ];
    });
    
    doc.autoTable({
      head: headers,
      body: rows,
      startY: 32,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [11, 59, 74], textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [240, 240, 240] }
    });
    
    doc.save(`historico_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast('✅ PDF exportado com sucesso!', 3000);
    hideLoading();
  } catch (e) {
    console.error('❌ Erro ao exportar PDF:', e);
    showToast('Erro ao exportar: ' + e.message, 4000);
    hideLoading();
  }
}

// ============================================================
// FUNÇÕES DE USUÁRIOS
// ============================================================
async function abrirListaUsuarios() {
  const portaria = getPortaria();
  if (!portaria) { showToast('Sessão expirada'); return; }

  document.getElementById('usersPortariaNome').textContent = `🏢 ${portaria.nome}`;
  document.getElementById('usersModal').classList.add('open');

  try {
    let query = supa.from('portarias').select('*');
    
    if (!isAdministrador()) {
      query = query.eq('portaria_id', portaria.id);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    allUsers = data || [];
    
    const list = document.getElementById('usersList');
    if (!allUsers.length) {
      list.innerHTML = '<p style="text-align:center;color:var(--text3);padding:20px 0;">Nenhum usuário nesta portaria</p>';
      return;
    }

    list.innerHTML = allUsers.map(user => {
      const roleLabel = Utils.getRoleLabel(user.tipo);
      const roleIcon = Utils.getRoleIcon(user.tipo);
      const roleClass = ['administrador', 'portaria', 'operador', 'validacoes'].includes(user.tipo) ? user.tipo : '';

      const isCurrentUser = user.id === currentUser?.id;
      const canManage = user.tipo !== 'administrador' && !isCurrentUser && (isAdministrador() || isPortaria());

      return `
        <div class="user-item">
          <div>
            <strong>${Utils.escapeHtml(user.nome)}</strong>
            <span class="user-role ${roleClass}">${roleIcon} ${Utils.escapeHtml(roleLabel)}</span>
            ${isCurrentUser ? ' <span style="font-size:10px;color:var(--text3);">(você)</span>' : ''}
            <div style="font-size:11px;color:var(--text3);">${Utils.escapeHtml(user.email)}</div>
            ${user.plano ? `<div style="font-size:10px;color:var(--text3);">📋 ${Utils.escapeHtml(user.plano)}</div>` : ''}
          </div>
          <div class="user-actions">
            ${canManage ? `<button onclick="abrirEditarUsuario('${user.id}')" title="Editar">✏️</button>` : ''}
            ${canManage ? `<button class="danger" onclick="removerUsuario('${user.id}')" title="Remover">🗑️</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  } catch (e) {
    showToast('Erro ao carregar usuários');
  }
}

async function removerUsuario(userId) {
  if (!confirm('Tem certeza que deseja remover este usuário?')) return;
  
  try {
    showLoading('Removendo usuário...');
    
    const { error } = await supa
      .from('portarias')
      .delete()
      .eq('id', userId);

    if (error) throw new Error(error.message);

    showToast('Usuário removido ✓', 3000);
    allUsers = allUsers.filter(u => u.id !== userId);
    
    if (isAdministrador()) {
      carregarPainelMaster();
    }
    
    hideLoading();
    
  } catch (e) {
    console.error('❌ Erro ao remover usuário:', e);
    showToast('Erro: ' + e.message, 4000);
    hideLoading();
  }
}

function closeUsersModal(e) {
  if (e.target === document.getElementById('usersModal')) {
    document.getElementById('usersModal').classList.remove('open');
  }
}

let usuarioEmEdicaoId = null;

function abrirEditarUsuario(userId) {
  const user = allUsers.find(u => u.id === userId);
  if (!user) { showToast('Usuário não encontrado'); return; }

  usuarioEmEdicaoId = userId;
  document.getElementById('editUserNome').value = user.nome || '';
  document.getElementById('editUserEmail').value = user.email || '';
  document.getElementById('editUserRole').value = user.tipo || 'operador';
  document.getElementById('editUserError').textContent = '';
  document.getElementById('editUserModal').classList.add('open');
}

function fecharEditUserModal() {
  document.getElementById('editUserModal').classList.remove('open');
  usuarioEmEdicaoId = null;
}

function closeEditUserModal(e) {
  if (e.target === document.getElementById('editUserModal')) {
    fecharEditUserModal();
  }
}

async function salvarEdicaoUsuario() {
  if (!usuarioEmEdicaoId) return;

  const nome = document.getElementById('editUserNome').value.trim();
  const tipo = document.getElementById('editUserRole').value;
  const errorDiv = document.getElementById('editUserError');
  const btn = document.getElementById('btnSalvarEditUser');
  const loadingDiv = document.getElementById('editUserLoading');

  errorDiv.textContent = '';

  if (!nome) {
    errorDiv.textContent = 'Digite o nome do usuário';
    return;
  }

  btn.disabled = true;
  btn.textContent = '⏳ Salvando...';
  loadingDiv.textContent = 'Salvando alterações...';

  try {
    const { error } = await supa
      .from('portarias')
      .update({ nome, tipo })
      .eq('id', usuarioEmEdicaoId);

    if (error) throw error;

    showToast('✅ Usuário atualizado!', 3000);
    fecharEditUserModal();
    await abrirListaUsuarios();

  } catch (e) {
    console.error('❌ Erro ao editar usuário:', e);
    errorDiv.textContent = 'Erro ao salvar: ' + e.message;
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar';
    loadingDiv.textContent = '';
  }
}

// ============================================================
// FUNÇÕES DE FILTROS
// ============================================================
function aplicarFiltrosLog() {
  showToast('🔍 Filtros aplicados', 1500);
  renderLog();
}

function limparFiltrosLog() {
  document.getElementById('filtroDataInicio').value = '';
  document.getElementById('filtroDataFim').value = '';
  document.getElementById('filtroTipo').value = '';
  document.getElementById('filtroStatusLog').value = '';
  document.getElementById('filtroPortaria').value = '';
  showToast('🔄 Filtros limpos', 1500);
  renderLog();
}

async function carregarPortarias() {
  try {
    const portaria = getPortaria();
    if (!portaria) return;
    
    let query = supa.from('portarias').select('id, nome').order('nome');
    
    if (!isAdministrador()) {
      query = query.eq('id', portaria.id);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    allPortarias = data || [];
    const select = document.getElementById('filtroPortaria');
    select.innerHTML = '<option value="">Todas</option>';
    allPortarias.forEach(p => {
      select.innerHTML += `<option value="${Utils.escapeHtml(p.id)}">${Utils.escapeHtml(p.nome)}</option>`;
    });
  } catch (e) { console.log('Erro ao carregar portarias:', e); }
}

function getValidacoesFiltradas(data) {
  const filtros = {
    dataInicio: document.getElementById('filtroDataInicio').value,
    dataFim: document.getElementById('filtroDataFim').value,
    tipo: document.getElementById('filtroTipo').value,
    status: document.getElementById('filtroStatusLog').value,
    portaria: document.getElementById('filtroPortaria').value
  };
  return data.filter(v => {
    const dataVal = new Date(v.dt);
    if (filtros.dataInicio) {
      const inicio = Utils.parseDate(filtros.dataInicio);
      if (dataVal < inicio) return false;
    }
    if (filtros.dataFim) {
      const fim = Utils.parseDate(filtros.dataFim);
      fim.setHours(23, 59, 59);
      if (dataVal > fim) return false;
    }
    if (filtros.tipo && v.tipo !== filtros.tipo) return false;
    if (filtros.status !== '') {
      const ok = filtros.status === 'true';
      if (v.ok !== ok) return false;
    }
    if (filtros.portaria && v.portaria_id !== filtros.portaria) return false;
    return true;
  });
}

// ============================================================
// RENDER LOG
// ============================================================
async function renderLog() {
  const div = document.getElementById('logList');
  div.innerHTML = '<p style="text-align:center;color:var(--text2);font-size:13px;padding:20px 0">⏳ Carregando...</p>';
  const portaria = getPortaria();
  if (!portaria) { div.innerHTML = '<p style="color:var(--red)">Sessão expirada</p>'; return; }
  try {
    let query = supa.from('validacoes').select('*').order('dt',{ascending:false}).limit(100);
    query = filtrarPorUnidade(query);
    
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (!data.length) { div.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg><p>Nenhuma validação ainda</p></div>`; return; }
    
    const filtrados = getValidacoesFiltradas(data);
    if (!filtrados.length) {
      div.innerHTML = `<div class="empty"><svg viewBox="0 0 24 24"><path d="M12 8v4l3 3"/><circle cx="12" cy="12" r="9"/></svg><p>Nenhum registro com os filtros atuais</p></div>`;
      return;
    }
    
    const permanencias = calcularTemposPermanencia(data);
    div.innerHTML = filtrados.slice(0, 50).map(l => {
      const dirLabel = l.tipo === 'entrada' ? 'Entrada' : l.tipo === 'saida' ? 'Saída' : '';
      const servicoLabel = l.servico ? ` · ${l.servico.charAt(0).toUpperCase() + l.servico.slice(1)}` : '';
      
      const portariaLabel = (isAdministrador() && l.portaria_nome) ? ` · ${l.portaria_nome}` : '';
      const permanenciaMs = permanencias.get(l);
      const permanenciaLabel = permanenciaMs != null ? `<br><span style="color:var(--cyan)">⏱ ${formatarDuracao(permanenciaMs)}</span>` : '';
      
      return `<div class="log-item">
        <div class="log-dot" style="background:${l.ok ? 'var(--green)' : 'var(--red)'}"></div>
        <div class="log-info">
          <div class="log-name">${l.motorista_nome} ${dirLabel ? `<span style="color:var(--text2);font-weight:400">· ${dirLabel}</span>` : ''}${servicoLabel}</div>
          <div class="log-sub">${l.motorista_placa||''} ${l.motorista_empresa ? '· '+l.motorista_empresa : ''}${portariaLabel}</div>
        </div>
        <div class="log-time">${new Date(l.dt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}<br>${new Date(l.dt).toLocaleDateString('pt-BR')}${permanenciaLabel}</div>
      </div>`;
    }).join('');
    
  } catch(e) {
    div.innerHTML = `<p style="color:var(--red);text-align:center;padding:20px 0">Erro ao carregar. <button onclick="renderLog()" style="background:none;border:none;color:var(--cyan);cursor:pointer;text-decoration:underline;">Tentar novamente</button></p>`;
  }
}

// ============================================================
// FUNÇÕES DE CADASTRO DE MOTORISTAS
// ============================================================
async function cadastrar() {
  if (!Utils.isOnline()) { showToast('Sem conexão com a internet'); return; }
  if (!podeCadastrarMotorista()) {
    showToast('⚠️ Você não tem permissão para cadastrar motoristas', 3000);
    return;
  }
  
  const nome = document.getElementById('f-nome').value.trim();
  const cpf = document.getElementById('f-cpf').value.trim();
  const cnh = document.getElementById('f-cnh').value.trim();
  const qrValidade = parseInt(document.getElementById('f-qr-validade').value) || 7;
  let isValid = true;
  
  document.querySelectorAll('.error-msg').forEach(el => el.classList.remove('show'));
  document.querySelectorAll('.field input').forEach(el => el.classList.remove('error'));
  
  if (!nome || nome.length < 3) {
    document.getElementById('err-nome').classList.add('show');
    document.getElementById('f-nome').classList.add('error');
    isValid = false;
  }
  if (!Utils.validateCPF(cpf)) {
    document.getElementById('err-cpf').textContent = 'CPF inválido.';
    document.getElementById('err-cpf').classList.add('show');
    document.getElementById('f-cpf').classList.add('error');
    isValid = false;
  }
  if (cnh && !Utils.validateCNH(cnh)) {
    document.getElementById('err-cnh').classList.add('show');
    document.getElementById('f-cnh').classList.add('error');
    isValid = false;
  }
  if (!isValid) { showToast('Corrija os campos destacados', 3000); return; }

  const btn = document.getElementById('btnCadastrar');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Salvando...';
  try {
    const novo = {
      nome, 
      cpf: cpf.replace(/\D/g,''), 
      cnh: cnh.replace(/\D/g,''),
      placa: document.getElementById('f-placa').value.trim().toUpperCase(),
      empresa: document.getElementById('f-empresa').value.trim(),
      whatsapp: document.getElementById('f-whats').value.replace(/\D/g,''),
      status: document.getElementById('f-status').value,
      qr_validade: qrValidade,
      portaria_id: getClienteId(),
      unidade_id: getUnidadeAtivaId()
    };
    const { data, error } = await supa.from('motoristas').insert(novo).select().single();
    if (error) throw new Error(error.message);
    
    if (fotoFile) {
      btn.textContent = '⏳ Enviando foto...';
      const url = await uploadFoto(data.id, fotoFile);
      if (url) await supa.from('motoristas').update({ foto_url: url }).eq('id', data.id);
    }
    
    ['f-nome','f-cpf','f-cnh','f-placa','f-empresa','f-whats'].forEach(f => document.getElementById(f).value = '');
    document.getElementById('f-status').value = 'autorizado';
    fotoFile = null;
    document.getElementById('f-foto').value = '';
    document.getElementById('fotoPreview').innerHTML = `<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
    document.querySelectorAll('.error-msg').forEach(el => el.classList.remove('show'));
    document.querySelectorAll('.field input').forEach(el => el.classList.remove('error'));
    showToast('Motorista cadastrado com sucesso ✓');
    showQRFor(data.id, data.nome, data.placa, data.empresa, data.whatsapp);
    await carregarTodosMotoristas();
    renderLista();
  } catch (e) {
    showToast('Erro: ' + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = originalText;
  }
}

async function uploadFoto(driverId, file) {
  if (!file) return null;
  try {
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${driverId}.${ext}`;
    const { error } = await supa.storage.from('fotos-motoristas').upload(path, file, { upsert: true, contentType: file.type });
    if (error) return null;
    const { data } = supa.storage.from('fotos-motoristas').getPublicUrl(path);
    return data.publicUrl;
  } catch (e) { return null; }
}

function previewFoto(e) {
  const file = e.target.files[0];
  if (!file || file.size > 5*1024*1024) {
    if (file) showToast('A foto deve ter no máximo 5MB');
    e.target.value = '';
    return;
  }
  fotoFile = file;
  const reader = new FileReader();
  reader.onload = ev => document.getElementById('fotoPreview').innerHTML = `<img src="${ev.target.result}">`;
  reader.readAsDataURL(file);
}

function previewEditFoto(e) {
  const file = e.target.files[0];
  if (!file || file.size > 5*1024*1024) {
    if (file) showToast('A foto deve ter no máximo 5MB');
    e.target.value = '';
    return;
  }
  editFotoFile = file;
  const reader = new FileReader();
  reader.onload = ev => document.getElementById('e-fotoPreview').innerHTML = `<img src="${ev.target.result}">`;
  reader.readAsDataURL(file);
}

document.getElementById('f-cpf').addEventListener('input', function() { this.value = Utils.formatCPF(this.value); });
document.getElementById('f-cnh').addEventListener('input', function() { this.value = this.value.replace(/\D/g,'').slice(0,11); });
document.getElementById('f-placa').addEventListener('input', function() { this.value = this.value.toUpperCase(); });
document.getElementById('f-whats').addEventListener('input', function() { this.value = Utils.formatPhone(this.value); });

// ============================================================
// FUNÇÕES DE DETALHE E EDIÇÃO
// ============================================================

function openDetail(id) {
  const m = allMotoristas.find(x => x.id === id);
  if (!m) { 
    showToast('Motorista não encontrado'); 
    return; 
  }
  
  currentDriverId = id;
  
  const fotoUrl = Utils.safeImageUrl(m.foto_url);
  document.getElementById('detailAvatar').innerHTML = fotoUrl ? `<img class="detail-photo" src="${fotoUrl}" alt="">` : Utils.escapeHtml(Utils.initials(m.nome));
  document.getElementById('detailNome').textContent = m.nome;
  document.getElementById('detailEmpresa').textContent = m.empresa || 'Sem empresa';
  
  let infoValidade = '—';
  if (m.qr_validade !== undefined && m.qr_validade !== null) {
    if (m.qr_validade === 0) {
      infoValidade = 'Ilimitado';
    } else {
      const criadoEm = new Date(m.criado_em);
      const dataExp = new Date(criadoEm);
      dataExp.setDate(dataExp.getDate() + m.qr_validade);
      infoValidade = `${m.qr_validade} dias (expira em ${dataExp.toLocaleDateString('pt-BR')})`;
    }
  }
  
  document.getElementById('detailRows').innerHTML = `
    <div class="detail-row"><span>CPF</span><span>${Utils.escapeHtml(m.cpf || '—')}</span></div>
    <div class="detail-row"><span>CNH</span><span>${Utils.escapeHtml(m.cnh || '—')}</span></div>
    <div class="detail-row"><span>Placa</span><span>${Utils.escapeHtml(m.placa || '—')}</span></div>
    <div class="detail-row"><span>WhatsApp</span><span>${Utils.escapeHtml(m.whatsapp ? Utils.formatPhone(m.whatsapp) : '—')}</span></div>
    <div class="detail-row"><span>Status</span><span class="${m.status === 'autorizado' ? 'badge badge-green' : m.status === 'bloqueado' ? 'badge badge-red' : 'badge badge-amber'}">${Utils.escapeHtml(m.status)}</span></div>
    <div class="detail-row"><span>Validade QR</span><span>${Utils.escapeHtml(infoValidade)}</span></div>
    <div class="detail-row"><span>Cadastrado em</span><span>${new Date(m.criado_em).toLocaleDateString('pt-BR')}</span></div>
  `;
  document.getElementById('detailModal').classList.add('open');
}

function openEditModal(id) {
  console.log('✏️ openEditModal chamado para ID:', id);
  
  if (!podeEditarMotorista()) {
    showToast('⚠️ Você não tem permissão para editar motoristas', 3000);
    return;
  }
  
  const m = allMotoristas.find(x => x.id === id);
  if (!m) { 
    showToast('Motorista não encontrado', 3000); 
    return; 
  }
  
  console.log('✅ Motorista encontrado:', m.nome);
  
  editDriverId = id;
  
  document.getElementById('e-nome').value = m.nome || '';
  document.getElementById('e-cpf').value = m.cpf || '';
  document.getElementById('e-cnh').value = m.cnh || '';
  document.getElementById('e-placa').value = m.placa || '';
  document.getElementById('e-empresa').value = m.empresa || '';
  document.getElementById('e-whats').value = Utils.formatPhone(m.whatsapp || '');
  document.getElementById('e-status').value = m.status || 'autorizado';
  
  const preview = document.getElementById('e-fotoPreview');
  if (m.foto_url) {
    const fotoUrl = Utils.safeImageUrl(m.foto_url);
    preview.innerHTML = fotoUrl ? `<img src="${fotoUrl}" alt="">` : '';
  } else {
    preview.innerHTML = `<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;
  }
  
  editFotoFile = null;
  document.getElementById('e-foto').value = '';
  
  document.querySelectorAll('#editForm .error-msg').forEach(el => el.classList.remove('show'));
  document.querySelectorAll('#editForm .field input').forEach(el => el.classList.remove('error'));
  
  document.getElementById('detailModal').classList.remove('open');
  document.getElementById('editModal').classList.add('open');
  
  console.log('✅ Modal de edição aberto para:', m.nome);
}

async function setStatus(status) {
  if (!Utils.isOnline()) { showToast('Sem conexão'); return; }
  if (!podeEditarMotorista()) {
    showToast('⚠️ Você não tem permissão para alterar status', 3000);
    return;
  }
  document.querySelectorAll('.status-btn').forEach(b => b.disabled = true);
  try {
    await supa.from('motoristas').update({ status }).eq('id', currentDriverId);
    document.getElementById('detailModal').classList.remove('open');
    showToast('Status atualizado ✓');
    await carregarTodosMotoristas();
    renderLista();
  } catch (e) { showToast('Erro: ' + e.message); }
  finally { document.querySelectorAll('.status-btn').forEach(b => b.disabled = false); }
}

async function deleteDriver() {
  if (!podeExcluirMotorista()) {
    showToast('⚠️ Você não tem permissão para excluir motoristas', 3000);
    return;
  }
  if (!confirm('Tem certeza?')) return;
  if (!Utils.isOnline()) { showToast('Sem conexão'); return; }
  const btn = document.querySelector('#detailModal .btn-ghost:last-child');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Removendo...';
  try {
    await supa.from('motoristas').delete().eq('id', currentDriverId);
    document.getElementById('detailModal').classList.remove('open');
    showToast('Motorista removido ✓');
    await carregarTodosMotoristas();
    renderLista();
  } catch (e) { showToast('Erro: ' + e.message); }
  finally { btn.disabled = false; btn.textContent = originalText; }
}

// ============================================================
// SALVAR EDIÇÃO - CORRIGIDO
// ============================================================
async function salvarEdicao() {
  if (!Utils.isOnline()) { showToast('Sem conexão com a internet'); return; }
  if (!podeEditarMotorista()) {
    showToast('⚠️ Você não tem permissão para editar motoristas', 3000);
    return;
  }
  const isValid = await validarEdicao();
  if (!isValid) { showToast('Corrija os campos destacados', 3000); return; }
  
  const btn = document.querySelector('#editModal .btn-primary');
  const originalText = btn.textContent;
  btn.disabled = true;
  btn.textContent = '⏳ Salvando...';
  showLoading('Salvando alterações...');
  try {
    const dados = {
      nome: document.getElementById('e-nome').value.trim(),
      cpf: document.getElementById('e-cpf').value.trim().replace(/\D/g,''),
      cnh: document.getElementById('e-cnh').value.trim().replace(/\D/g,''),
      placa: document.getElementById('e-placa').value.trim().toUpperCase(),
      empresa: document.getElementById('e-empresa').value.trim(),
      whatsapp: document.getElementById('e-whats').value.replace(/\D/g,''),
      status: document.getElementById('e-status').value
    };
    const { error } = await supa.from('motoristas').update(dados).eq('id', editDriverId);
    if (error) throw new Error(error.message);
    if (editFotoFile) {
      const url = await uploadFoto(editDriverId, editFotoFile);
      if (url) await supa.from('motoristas').update({ foto_url: url }).eq('id', editDriverId);
    }
    document.getElementById('editModal').classList.remove('open');
    showToast('Motorista atualizado ✓');
    await carregarTodosMotoristas();
    renderLista();
    if (document.getElementById('detailModal').classList.contains('open')) openDetail(editDriverId);
  } catch (e) { 
    showToast('Erro: ' + e.message); 
  }
  finally { 
    hideLoading(); 
    btn.disabled = false; 
    btn.textContent = originalText; 
  }
}

async function validarEdicao() {
  const nome = document.getElementById('e-nome').value.trim();
  const cpf = document.getElementById('e-cpf').value.trim();
  const cnh = document.getElementById('e-cnh').value.trim();
  let isValid = true;
  document.querySelectorAll('#editForm .error-msg').forEach(el => el.classList.remove('show'));
  document.querySelectorAll('#editForm .field input').forEach(el => el.classList.remove('error'));
  if (!nome || nome.length < 3) {
    document.getElementById('err-e-nome').classList.add('show');
    document.getElementById('e-nome').classList.add('error');
    isValid = false;
  }
  if (!Utils.validateCPF(cpf)) {
    document.getElementById('err-e-cpf').textContent = 'CPF inválido.';
    document.getElementById('err-e-cpf').classList.add('show');
    document.getElementById('e-cpf').classList.add('error');
    isValid = false;
  }
  if (cnh && !Utils.validateCNH(cnh)) {
    document.getElementById('err-e-cnh').classList.add('show');
    document.getElementById('e-cnh').classList.add('error');
    isValid = false;
  }
  if (isValid && Utils.validateCPF(cpf)) {
    const r = await verificarCPFDuplicadoEdicao(cpf, editDriverId);
    if (r.duplicado) {
      document.getElementById('err-e-cpf').textContent = r.mensagem;
      document.getElementById('err-e-cpf').classList.add('show');
      document.getElementById('e-cpf').classList.add('error');
      isValid = false;
    }
  }
  return isValid;
}

document.getElementById('e-cpf').addEventListener('input', function() { this.value = Utils.formatCPF(this.value); });
document.getElementById('e-cnh').addEventListener('input', function() { this.value = this.value.replace(/\D/g,'').slice(0,11); });
document.getElementById('e-placa').addEventListener('input', function() { this.value = this.value.toUpperCase(); });
document.getElementById('e-whats').addEventListener('input', function() { this.value = Utils.formatPhone(this.value); });

// ============================================================
// FUNÇÕES DE VERIFICAÇÃO CPF DUPLICADO
// ============================================================
async function verificarCPFDuplicado(cpf) {
  try {
    const cpfLimpo = cpf.replace(/\D/g, '');
    const { data, error } = await supa.from('motoristas').select('cpf, id, nome').eq('cpf', cpfLimpo).maybeSingle();
    if (error) return { duplicado: false };
    if (data) return { duplicado: true, motorista: data, mensagem: `⚠️ CPF já cadastrado para: ${data.nome}` };
    return { duplicado: false };
  } catch (e) { return { duplicado: false }; }
}

async function verificarCPFDuplicadoEdicao(cpf, idAtual) {
  try {
    const cpfLimpo = cpf.replace(/\D/g, '');
    const { data, error } = await supa.from('motoristas').select('cpf, id, nome').eq('cpf', cpfLimpo).neq('id', idAtual).maybeSingle();
    if (error) return { duplicado: false };
    if (data) return { duplicado: true, motorista: data, mensagem: `⚠️ CPF já cadastrado para: ${data.nome}` };
    return { duplicado: false };
  } catch (e) { return { duplicado: false }; }
}

// ============================================================
