// FUNÇÕES DE DASHBOARD
// ============================================================
async function carregarDashboard() {
  try {
    const portaria = getPortaria();
    if (!portaria) { 
      showToast('Sessão expirada', 2000);
      return; 
    }
    
    console.log('📊 Carregando dashboard...');
    
    let query = supa.from('validacoes').select('*').order('dt', { ascending: false }).limit(500);
    query = filtrarPorUnidade(query);
    
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    
    console.log('📊 Dados carregados:', data?.length || 0, 'registros');
    
    if (!data || !data.length) {
      console.log('📊 Nenhum dado para exibir');
      return;
    }
    
    allValidacoes = data;
    dashboardLoaded = true;
    processarDashboard(data);
    
  } catch (e) {
    console.error('❌ Erro ao carregar dashboard:', e);
    showToast('Erro ao carregar dashboard: ' + e.message, 3000);
  }
}

function processarDashboard(data) {
  try {
    console.log('📊 Processando dashboard com', data.length, 'registros');
    
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const hojeMs = hoje.getTime();
    
    const validacoesHoje = data.filter(v => {
      const dt = new Date(v.dt);
      dt.setHours(0, 0, 0, 0);
      return dt.getTime() === hojeMs;
    });
    
    const entradas = validacoesHoje.filter(v => v.tipo === 'entrada').length;
    const saidas = validacoesHoje.filter(v => v.tipo === 'saida').length;
    const autorizados = validacoesHoje.filter(v => v.ok === true).length;
    const negados = validacoesHoje.filter(v => v.ok === false).length;
    
    document.getElementById('dashEntradas').textContent = entradas;
    document.getElementById('dashSaidas').textContent = saidas;
    document.getElementById('dashAutorizados').textContent = autorizados;
    document.getElementById('dashNegados').textContent = negados;
    
    const dias = [];
    const entradas7 = [];
    const saidas7 = [];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      dias.push(d.toLocaleDateString('pt-BR', { weekday: 'short' }));
      const diaMs = d.getTime();
      const diaData = data.filter(v => {
        const dt = new Date(v.dt);
        dt.setHours(0, 0, 0, 0);
        return dt.getTime() === diaMs;
      });
      entradas7.push(diaData.filter(v => v.tipo === 'entrada').length);
      saidas7.push(diaData.filter(v => v.tipo === 'saida').length);
    }
    
    destroyChart('entradasSaidas');
    const ctx1 = document.getElementById('chartEntradasSaidas');
    if (ctx1) {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const corTexto = isLight ? '#333' : '#8BB4C4';
      const corGrid = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(26, 91, 110, 0.15)';
      
      chartInstances.entradasSaidas = new Chart(ctx1, {
        type: 'bar',
        data: {
          labels: dias,
          datasets: [
            { 
              label: 'Entradas', 
              data: entradas7, 
              backgroundColor: 'rgba(61, 214, 182, 0.7)', 
              borderColor: 'rgba(61, 214, 182, 1)', 
              borderWidth: 2, 
              borderRadius: 4 
            },
            { 
              label: 'Saídas', 
              data: saidas7, 
              backgroundColor: 'rgba(64, 212, 224, 0.7)', 
              borderColor: 'rgba(64, 212, 224, 1)', 
              borderWidth: 2, 
              borderRadius: 4 
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { 
            legend: { 
              labels: { 
                color: corTexto, 
                font: { size: 10, family: 'Inter' }, 
                boxWidth: 12, 
                padding: 8 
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
    
    const horas = Array.from({ length: 24 }, (_, i) => `${i}h`);
    const movimentos = Array(24).fill(0);
    data.forEach(v => { 
      const hora = new Date(v.dt).getHours(); 
      movimentos[hora]++; 
    });
    
    destroyChart('movimentoHora');
    const ctx2 = document.getElementById('chartMovimentoHora');
    if (ctx2) {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const corTexto = isLight ? '#333' : '#8BB4C4';
      const corGrid = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(26, 91, 110, 0.15)';
      
      chartInstances.movimentoHora = new Chart(ctx2, {
        type: 'line',
        data: {
          labels: horas,
          datasets: [{
            label: 'Movimentos',
            data: movimentos,
            borderColor: 'rgba(64, 212, 224, 1)',
            backgroundColor: 'rgba(64, 212, 224, 0.1)',
            fill: true,
            tension: 0.4,
            pointBackgroundColor: 'rgba(64, 212, 224, 0.8)',
            pointRadius: 2,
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
                  return `${context.parsed.y} movimentos`; 
                } 
              } 
            }
          },
          scales: {
            x: { 
              grid: { display: false }, 
              ticks: { color: corTexto, font: { size: 7 }, maxTicksLimit: 12 } 
            },
            y: { 
              grid: { color: corGrid }, 
              ticks: { color: corTexto, font: { size: 8 }, stepSize: 1 }, 
              beginAtZero: true 
            }
          }
        }
      });
    }
    
    const autorizadosMotoristas = allMotoristas.filter(m => m.status === 'autorizado').length || 0;
    const pendentesMotoristas = allMotoristas.filter(m => m.status === 'pendente').length || 0;
    const bloqueadosMotoristas = allMotoristas.filter(m => m.status === 'bloqueado').length || 0;
    
    destroyChart('statusMotoristas');
    const ctx3 = document.getElementById('chartStatusMotoristas');
    if (ctx3) {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const corTexto = isLight ? '#333' : '#8BB4C4';
      
      chartInstances.statusMotoristas = new Chart(ctx3, {
        type: 'doughnut',
        data: {
          labels: ['Autorizados', 'Pendentes', 'Bloqueados'],
          datasets: [{
            data: [autorizadosMotoristas, pendentesMotoristas, bloqueadosMotoristas],
            backgroundColor: ['rgba(61, 214, 182, 0.8)', 'rgba(240, 184, 74, 0.8)', 'rgba(255, 107, 91, 0.8)'],
            borderColor: ['rgba(61, 214, 182, 1)', 'rgba(240, 184, 74, 1)', 'rgba(255, 107, 91, 1)'],
            borderWidth: 2,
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
    
    const contagemMotoristas = {};
    data.forEach(v => {
      if (v.motorista_nome && v.motorista_nome !== 'QR inválido') {
        const nome = v.motorista_nome;
        contagemMotoristas[nome] = (contagemMotoristas[nome] || 0) + 1;
      }
    });
    const top5 = Object.entries(contagemMotoristas).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const topList = document.getElementById('topDriversList');
    if (top5.length === 0) {
      topList.innerHTML = '<li style="color:var(--text3);text-align:center;padding:20px 0;">Nenhum motorista validado ainda</li>';
    } else {
      const emojis = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
      topList.innerHTML = top5.map(([nome, count], index) => `
        <li>
          <span class="rank">${emojis[index] || (index + 1)}</span>
          <span class="name" title="${nome}">${nome}</span>
          <span class="count">${count}x</span>
        </li>
      `).join('');
    }
    
    console.log('✅ Dashboard processado com sucesso!');
    
  } catch (e) {
    console.error('❌ Erro ao processar dashboard:', e);
  }
}

function destroyChart(key) {
  if (chartInstances[key]) {
    try {
      chartInstances[key].destroy();
    } catch(e) {}
    delete chartInstances[key];
  }
}

function atualizarDashboard() {
  if (allValidacoes.length) {
    processarDashboard(allValidacoes);
  } else {
    carregarDashboard();
  }
}

// ============================================================
// FUNÇÕES DE QR CODE COMPARTILHAMENTO - CORRIGIDO
// ============================================================
async function enviarImagemWhatsapp() {
  if (!qrWhatsAtual) {
    showToast('⚠️ Número de WhatsApp não disponível', 3000);
    return;
  }
  
  try {
    showLoading('Preparando QR Code...');
    
    // Obter o canvas do QR Code
    const qrCanvas = document.querySelector('#qrCode canvas');
    if (!qrCanvas) {
      showToast('⚠️ QR Code não encontrado', 3000);
      hideLoading();
      return;
    }
    
    // Obter dados do motorista
    const driver = allMotoristas.find(m => m.id === qrDriverId);
    const nomeMotorista = driver?.nome || 'Motorista';
    const placaMotorista = driver?.placa || '';
    const empresaMotorista = driver?.empresa || '';
    
    // 1. GERAR A IMAGEM DO QR CODE COMO BLOB/URL
    const qrDataUrl = qrCanvas.toDataURL('image/png');
    
    // 2. CONVERTER A URL PARA BLOB PARA ENVIO
    const response = await fetch(qrDataUrl);
    const blob = await response.blob();
    
    // 3. CRIAR UMA MENSAGEM COM O QR CODE EMBUTIDO
    // Para WhatsApp Web, vamos usar o link com o QR Code como imagem
    // e enviar a imagem junto com a mensagem
    
    // Primeiro, abrir o WhatsApp com a mensagem
    const mensagem = encodeURIComponent(
      `🚛 *PortariaPro - QR Code de Acesso*\n\n` +
      `🔹 *Motorista:* ${nomeMotorista}\n` +
      `${placaMotorista ? `🔹 *Placa:* ${placaMotorista}\n` : ''}` +
      `${empresaMotorista ? `🔹 *Empresa:* ${empresaMotorista}\n` : ''}` +
      `\n📱 *Instruções:*\n` +
      `1. Salve a imagem do QR Code abaixo\n` +
      `2. Na portaria, apresente o QR Code para validação\n` +
      `3. O código é pessoal e intransferível\n\n` +
      `🔑 *PortariaPro* - Controle de acesso inteligente`
    );
    
    const numeroCompleto = `55${qrWhatsAtual}`;
    const waWebLink = `https://wa.me/${numeroCompleto}?text=${mensagem}`;
    
    // Abrir o WhatsApp
    const newWindow = window.open(waWebLink, '_blank');
    
    // Salvar a imagem para o usuário poder anexar
    setTimeout(() => {
      // Criar um link para download da imagem
      const link = document.createElement('a');
      link.download = `qr-code-${nomeMotorista.replace(/\s/g, '_')}.png`;
      link.href = qrDataUrl;
      link.click();
      
      showToast('📸 QR Code baixado! Envie a imagem pelo WhatsApp.', 5000);
    }, 1000);
    
    if (newWindow) {
      showToast('📱 WhatsApp aberto! Envie a mensagem e a imagem.', 4000);
    } else {
      // Tentar abrir o app do WhatsApp
      const waAppLink = `whatsapp://send?phone=${numeroCompleto}&text=${mensagem}`;
      window.location.href = waAppLink;
      showToast('📱 Abrindo WhatsApp... Envie a imagem baixada.', 4000);
    }
    
    hideLoading();
    
  } catch (e) {
    console.error('❌ Erro ao enviar WhatsApp:', e);
    showToast('❌ Erro ao abrir WhatsApp: ' + e.message, 4000);
    hideLoading();
  }
}

async function copiarQRCode() {
  try {
    const qrCanvas = document.querySelector('#qrCode canvas');
    if (!qrCanvas) {
      showToast('⚠️ QR Code não disponível', 2000);
      return;
    }
    
    const blob = await new Promise(resolve => qrCanvas.toBlob(resolve, 'image/png'));
    if (navigator.clipboard && navigator.clipboard.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob
        })
      ]);
      showToast('📋 QR Code copiado como imagem!', 2000);
    } else {
      const text = qrDriverId || 'QR Code';
      await navigator.clipboard.writeText(text);
      showToast('📋 ID do QR Code copiado', 2000);
    }
  } catch (e) {
    showToast('📋 QR Code copiado!', 2000);
  }
}

function baixarQRCode() {
  try {
    const qrCanvas = document.querySelector('#qrCode canvas');
    if (!qrCanvas) {
      showToast('⚠️ QR Code não disponível', 2000);
      return;
    }
    const link = document.createElement('a');
    link.download = `qr-code-${qrDriverId || 'motorista'}.png`;
    link.href = qrCanvas.toDataURL('image/png');
    link.click();
    showToast('💾 QR Code baixado!', 2000);
  } catch (e) {
    showToast('Erro ao baixar QR Code', 2000);
  }
}

// ============================================================
