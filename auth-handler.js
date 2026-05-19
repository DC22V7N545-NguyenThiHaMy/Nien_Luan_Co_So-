// Backend API base URL
const API_BASE = 'http://127.0.0.1:8000';

// Helper to detect admin user
function isAdmin(user) {
    if (!user) return false;
    return user.vai_tro_id === 2 || user.email === 'admin@gmail.com';
}

// Get DOM elements (check if they exist first)
const loginModal = document.getElementById('login-modal');
const registerModal = document.getElementById('register-modal');
const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const userMenu = document.getElementById('user-menu');
const userMenuToggle = document.getElementById('user-menu-toggle');
const userDropdown = document.getElementById('user-dropdown');
const userName = document.getElementById('user-name');
const userEmail = document.getElementById('user-email');
const userAdminLink = document.getElementById('user-admin-link');
const logoutLink = document.getElementById('logout-link');
const loginCloseBtn = document.getElementById('login-close-btn');
const registerCloseBtn = document.getElementById('register-close-btn');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const loginMessage = document.getElementById('login-message');
const registerMessage = document.getElementById('register-message');
const showRegisterFromLogin = document.getElementById('show-register-from-login');
const showLoginFromRegister = document.getElementById('show-login-from-register');

// Utility function to show messages
function showAuthMessage(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = 'auth-message ' + type;
    element.style.display = 'block';
}

function clearAuthMessage(element) {
    if (!element) return;
    element.textContent = '';
    element.className = 'auth-message';
    element.style.display = 'none';
}

// Open/Close Modals
function openModal(modal) {
    if (!modal) return;
    modal.style.display = 'block';
    if (loginMessage) clearAuthMessage(loginMessage);
    if (registerMessage) clearAuthMessage(registerMessage);
}

function closeModal(modal) {
    if (!modal) return;
    modal.style.display = 'none';
    const form = modal.querySelector('form');
    if (form) form.reset();
    if (loginMessage) clearAuthMessage(loginMessage);
    if (registerMessage) clearAuthMessage(registerMessage);
}

// Update UI based on authentication status
function updateAuthUI() {
    try {
        const userStr = localStorage.getItem('user');
        const user = userStr ? JSON.parse(userStr) : null;
        const authButtons = document.querySelectorAll('.nav-links .auth-buttons, .auth-buttons');

        console.log('updateAuthUI called, user:', user);

        if (user) {
            // User is logged in
            authButtons.forEach(btn => {
                if (btn) btn.style.display = 'none';
            });
            if (userMenu) {
                if (userName) userName.textContent = user.ho_ten || 'User';
                if (userEmail) userEmail.textContent = user.email || '';
                if (userAdminLink) userAdminLink.style.display = isAdmin(user) ? 'block' : 'none';
                userMenu.style.display = 'inline-block';
            }
            console.log('User menu displayed');
        } else {
            // User is logged out
            authButtons.forEach(btn => {
                if (btn) btn.style.display = 'inline';
            });
            if (userMenu) userMenu.style.display = 'none';
            console.log('Auth buttons displayed');
        }
    } catch (error) {
        console.error('Error in updateAuthUI:', error);
    }
}

// Handle Logout
function handleLogout(e) {
    if (e) e.preventDefault();
    localStorage.removeItem('user');
    updateAuthUI();
    if (loginMessage) {
        showAuthMessage(loginMessage, 'Bạn đã đăng xuất.', 'success');
        openModal(loginModal);
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('auth-handler.js: DOMContentLoaded');
    // Update UI based on current auth status
    // Use setTimeout to ensure all elements are ready
    setTimeout(() => {
        updateAuthUI();
    }, 100);

    // Event Listeners for Modals
    if (loginBtn) {
        loginBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openModal(loginModal);
        });
    }

    if (registerBtn) {
        registerBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openModal(registerModal);
        });
    }

    if (loginCloseBtn) {
        loginCloseBtn.addEventListener('click', () => closeModal(loginModal));
    }

    if (registerCloseBtn) {
        registerCloseBtn.addEventListener('click', () => closeModal(registerModal));
    }

    // Close modal when clicking outside
    window.addEventListener('click', (event) => {
        if (event.target == loginModal) {
            closeModal(loginModal);
        }
        if (event.target == registerModal) {
            closeModal(registerModal);
        }
    });

    if (showRegisterFromLogin) {
        showRegisterFromLogin.addEventListener('click', (e) => {
            e.preventDefault();
            closeModal(loginModal);
            openModal(registerModal);
        });
    }

    if (showLoginFromRegister) {
        showLoginFromRegister.addEventListener('click', (e) => {
            e.preventDefault();
            closeModal(registerModal);
            openModal(loginModal);
        });
    }

    // Handle Registration
    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const ho_ten = document.getElementById('register-fullname').value;
            const email = document.getElementById('register-email').value;
            const so_dien_thoai = document.getElementById('register-phone').value;
            const mat_khau = document.getElementById('register-password').value;
            const confirmPassword = document.getElementById('register-confirm-password').value;

            if (mat_khau !== confirmPassword) {
                showAuthMessage(registerMessage, 'Mật khẩu xác nhận không khớp.', 'error');
                return;
            }

            try {
                const response = await fetch(`${API_BASE}/api/register`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ ho_ten, email, so_dien_thoai, mat_khau }),
                });

                const result = await response.json();

                if (response.ok) {
                    showAuthMessage(registerMessage, result.message, 'success');
                    registerForm.reset();
                    setTimeout(() => {
                        closeModal(registerModal);
                        openModal(loginModal);
                    }, 2000);
                } else {
                    showAuthMessage(registerMessage, result.message || 'Đăng ký thất bại.', 'error');
                }
            } catch (error) {
                console.error('Error during registration:', error);
                showAuthMessage(registerMessage, 'Đã xảy ra lỗi khi đăng ký. Vui lòng thử lại sau.', 'error');
            }
        });
    }

    // Handle Login
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const email = document.getElementById('login-email').value;
            const mat_khau = document.getElementById('login-password').value;

            try {
                const response = await fetch(`${API_BASE}/api/login`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ email, mat_khau }),
                });

                const result = await response.json();

                if (response.ok) {
                    showAuthMessage(loginMessage, result.message, 'success');
                    localStorage.setItem('user', JSON.stringify(result.user));
                    updateAuthUI();
                    setTimeout(() => {
                        if (isAdmin(result.user)) {
                            window.location.href = 'admin.html';
                        } else {
                            closeModal(loginModal);
                        }
                    }, 800);
                } else {
                    showAuthMessage(loginMessage, result.message || 'Đăng nhập thất bại.', 'error');
                }
            } catch (error) {
                console.error('Error during login:', error);
                showAuthMessage(loginMessage, 'Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại sau.', 'error');
            }
        });
    }

    // User menu dropdown toggle
    if (userMenuToggle && userDropdown) {
        userMenuToggle.addEventListener('click', (e) => {
            e.preventDefault();
            userDropdown.classList.toggle('open');
        });
        window.addEventListener('click', (e) => {
            if (userMenu && !userMenu.contains(e.target)) {
                userDropdown.classList.remove('open');
            }
        });
    }

    // Logout button event listener
    if (logoutLink) {
        logoutLink.addEventListener('click', handleLogout);
    }
});

