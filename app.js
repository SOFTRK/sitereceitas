// =====================================================
//   APP.JS - Versão Minimalista para Funcionar Sem Servidor
//   - Removido LocalStorage para receitas seed (usando hard-coded HTML).
//   - Mantido para login, cadastro (com CEP), comentários, favoritos, denúncias.
//   - Favoritos e comentários salvos em LocalStorage por ID.
//   - Dark mode mantido.
//   =====================================================

(() => {
  // Theme toggle
  function toggleTheme() {
    const theme = localStorage.getItem('sabora_theme_v1') === 'dark' ? 'light' : 'dark';
    localStorage.setItem('sabora_theme_v1', theme);
    document.body.classList.toggle('dark-mode', theme === 'dark');
  }

  // Hash senha (simples, para local)
  async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Auth
  async function register(nome, email, senha, cep, rua, numero, bairro, cidade, estado) {
    email = email.toLowerCase().trim();
    if (!nome || !email || !senha || senha.length < 6 || !cep) return { ok: false, msg: 'Preencha todos os campos obrigatórios (incluindo CEP).' };
    const users = JSON.parse(localStorage.getItem('sabora_users_v1') || '[]');
    if (users.some(u => u.email === email)) return { ok: false, msg: 'E-mail já cadastrado.' };
    const hashed = await hashPassword(senha);
    const user = { id: Date.now(), nome, email, senha: hashed, cep, rua, numero, bairro, cidade, estado };
    users.push(user);
    localStorage.setItem('sabora_users_v1', JSON.stringify(users));
    return { ok: true, msg: 'Cadastro realizado!' };
  }

  async function login(email, senha) {
    email = email.toLowerCase().trim();
    const hashed = await hashPassword(senha);
    const users = JSON.parse(localStorage.getItem('sabora_users_v1') || '[]');
    const user = users.find(u => u.email === email && u.senha === hashed);
    if (!user) return { ok: false, msg: 'Credenciais inválidas.' };
    localStorage.setItem('sabora_logged_v1', JSON.stringify(user));
    return { ok: true, msg: 'Login realizado!' };
  }

  function logout() { localStorage.removeItem('sabora_logged_v1'); window.location.href = 'index.html'; }

  function currentUser() { return JSON.parse(localStorage.getItem('sabora_logged_v1') || 'null'); }

  // Favoritos
  function toggleFav(id) {
    if (!currentUser()) return { ok: false, msg: 'Faça login para favoritar.' };
    const favs = JSON.parse(localStorage.getItem('sabora_favs_v1') || '[]');
    const userFavs = favs.find(f => f.userId === currentUser().id) || { userId: currentUser().id, recipes: [] };
    const index = userFavs.recipes.indexOf(id);
    if (index > -1) {
      userFavs.recipes.splice(index, 1);
    } else {
      userFavs.recipes.push(id);
    }
    const favsIndex = favs.findIndex(f => f.userId === currentUser().id);
    if (favsIndex > -1) {
      favs[favsIndex] = userFavs;
    } else {
      favs.push(userFavs);
    }
    localStorage.setItem('sabora_favs_v1', JSON.stringify(favs));
    return { ok: true };
  }

  function isFav(id) {
    const favs = JSON.parse(localStorage.getItem('sabora_favs_v1') || '[]');
    const userFavs = favs.find(f => f.userId === currentUser()?.id);
    return userFavs && userFavs.recipes.includes(id);
  }

  // Denúncias
  function fileDenuncia(idReceita, motivo) {
    const denuncias = JSON.parse(localStorage.getItem('sabora_denuncias_v1') || '[]');
    const d = { receitaId: idReceita, motivo: motivo || 'Não informado', data: new Date().toISOString(), userId: currentUser()?.id };
    denuncias.push(d);
    localStorage.setItem('sabora_denuncias_v1', JSON.stringify(denuncias));
    return { ok: true, msg: 'Denúncia enviada.' };
  }

  // Comentários
  function addComment(idReceita, texto) {
    if (!currentUser()) return { ok: false, msg: 'Faça login para comentar.' };
    if (!texto.trim()) return { ok: false, msg: 'Comentário vazio.' };
    const comments = JSON.parse(localStorage.getItem('comments_' + idReceita) || '[]');
    const c = { nome: currentUser().nome, texto: texto.trim(), data: new Date().toISOString() };
    comments.push(c);
    localStorage.setItem('comments_' + idReceita, JSON.stringify(comments));
    return { ok: true, msg: 'Comentário adicionado.' };
  }

  // DOM Loaded
  document.addEventListener('DOMContentLoaded', () => {
    // Apply theme
    document.body.classList.toggle('dark-mode', localStorage.getItem('sabora_theme_v1') === 'dark');

    // Theme toggle button
    const themeBtn = document.getElementById('themeToggle');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);

    // Login
    const formLogin = document.getElementById('formLogin');
    if (formLogin) {
      formLogin.addEventListener('submit', async e => {
        e.preventDefault();
        const email = document.getElementById('emailLogin').value.trim();
        const senha = document.getElementById('senhaLogin').value;
        const res = await login(email, senha);
        alert(res.msg);
        if (res.ok) window.location.href = 'perfil.html';
      });
    }

    // Cadastro
    const formCadastro = document.getElementById('formCadastro');
    if (formCadastro) {
      const cepInput = document.getElementById('cepCadastro');
      if (cepInput) {
        cepInput.addEventListener('blur', async () => {
          const cep = cepInput.value.replace(/\D/g, '');
          if (cep.length === 8) {
            try {
              const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
              const data = await response.json();
              if (!data.erro) {
                document.getElementById('ruaCadastro').value = data.logradouro;
                document.getElementById('bairroCadastro').value = data.bairro;
                document.getElementById('cidadeCadastro').value = data.localidade;
                document.getElementById('estadoCadastro').value = data.uf;
              } else {
                alert('CEP não encontrado.');
              }
            } catch (error) {
              alert('Erro ao buscar CEP.');
            }
          }
        });
      }
      formCadastro.addEventListener('submit', async e => {
        e.preventDefault();
        const nome = document.getElementById('nomeCadastro').value.trim();
        const email = document.getElementById('emailCadastro').value.trim();
        const senha = document.getElementById('senhaCadastro').value;
        const cep = document.getElementById('cepCadastro').value.trim();
        const rua = document.getElementById('ruaCadastro').value.trim();
        const numero = document.getElementById('numeroCadastro').value.trim();
        const bairro = document.getElementById('bairroCadastro').value.trim();
        const cidade = document.getElementById('cidadeCadastro').value.trim();
        const estado = document.getElementById('estadoCadastro').value.trim();
        const res = await register(nome, email, senha, cep, rua, numero, bairro, cidade, estado);
        alert(res.msg);
        if (res.ok) window.location.href = 'login.html';
      });
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) logoutBtn.addEventListener('click', logout);

    // Favoritos em páginas estáticas
    const favBtn = document.getElementById('favBtn');
    if (favBtn) {
      const id = window.location.pathname.match(/id=(\d+)/)?.[1] || 'unknown';
      const isFavorite = isFav(id);
      favBtn.innerHTML = `<i class="bi bi-heart${isFavorite ? '-fill' : ''}"></i> ${isFavorite ? 'Remover Favorito' : 'Favoritar'}`;
      favBtn.classList.toggle('btn-danger', isFavorite);
      favBtn.classList.toggle('btn-outline-danger', !isFavorite);
      favBtn.addEventListener('click', () => {
        toggleFav(id);
        location.reload();
      });
    }

    // Comentários em páginas estáticas
    const commentsList = document.getElementById('commentsList');
    if (commentsList) {
      const id = window.location.pathname.match(/id=(\d+)/)?.[1] || 'unknown';
      const comments = JSON.parse(localStorage.getItem('comments_' + id) || '[]');
      commentsList.innerHTML = comments.length === 0 ? '<p class="text-muted">Nenhum comentário ainda.</p>' : comments.map(c => `
        <div class="card mb-2">
          <div class="card-body">
            <strong>${c.nome}</strong> <small class="text-muted">${new Date(c.data).toLocaleString()}</small>
            <p>${c.texto}</p>
          </div>
        </div>`).join('');
      const formComment = document.getElementById('formComment');
      if (formComment) {
        formComment.addEventListener('submit', e => {
          e.preventDefault();
          const texto = document.getElementById('commentText').value;
          const res = addComment(id, texto);
          if (res.ok) location.reload();
        });
      }
    }

    // Denúncia
    const formDen = document.getElementById('formDenuncia');
    if (formDen) {
      const id = window.location.pathname.match(/id=(\d+)/)?.[1] || 'unknown';
      formDen.addEventListener('submit', e => {
        e.preventDefault();
        const motivo = document.getElementById('motivoDenuncia').value.trim();
        const res = fileDenuncia(id, motivo);
        alert(res.msg);
        if (res.ok) window.location.href = window.location.pathname; // Reload or back
      });
    }
  });
})();