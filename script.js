// Backend API base URL (change this to the port where PHP is running)
const API_BASE = 'http://127.0.0.1:8000';

// Helper to detect admin user
function isAdmin(user) {
    if (!user) return false;
    return user.vai_tro_id === 2 || user.email === 'admin@gmail.com';
}

// ==== CART HELPERS (localStorage) ====
function getCart() {
    try {
        const raw = localStorage.getItem('cart');
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error('Failed to parse cart from localStorage:', e);
        return [];
    }
}

function saveCart(cart) {
    try {
        localStorage.setItem('cart', JSON.stringify(cart));
    } catch (e) {
        console.error('Failed to save cart to localStorage:', e);
    }
}

function addToCartItem(product, quantity = 1) {
    if (!product || !product.id) {
        console.error('addToCartItem: invalid product', product);
        return;
    }
    const cart = getCart();
    const id = String(product.id);
    const existing = cart.find(item => String(item.id) === id);
    const maxQty = product.so_luong_ton && product.so_luong_ton > 0 ? product.so_luong_ton : Infinity;
    if (existing) {
        existing.so_luong = Math.min(existing.so_luong + quantity, maxQty);
    } else {
        cart.push({
            id: id,
            ten_san_pham: product.ten_san_pham || 'Sản phẩm',
            gia: product.gia_khuyen_mai && product.gia_khuyen_mai > 0 ? product.gia_khuyen_mai : product.gia_niem_yet,
            hinh_anh: product.hinh_anh || null,
            so_luong: Math.min(quantity, maxQty),
            so_luong_ton: product.so_luong_ton ?? null
        });
    }
    saveCart(cart);
}

// Lưu cache sản phẩm để dùng khi thêm giỏ ở trang chính
let PRODUCTS_CACHE = [];

// Function to fetch categories and render in navigation dropdown
async function fetchAndRenderCategories() {
    const categoryDropdown = document.getElementById('categories-dropdown');
    const categoryList = document.querySelector('.category-list');
    
    try {
        const response = await fetch(`${API_BASE}/api/categories`);
        const categories = await response.json();

        // Render in navigation dropdown
        if (categoryDropdown) {
            categoryDropdown.innerHTML = '';
            if (categories.length > 0) {
                categories.forEach(category => {
                    const li = document.createElement('li');
                    li.innerHTML = `<a href="#" data-category-id="${category.id}">${category.ten_danh_muc}</a>`;
                    li.querySelector('a').addEventListener('click', (e) => {
                        e.preventDefault();
                        // Có thể thêm filter sản phẩm theo danh mục sau
                        console.log('Category clicked:', category.ten_danh_muc);
                    });
                    categoryDropdown.appendChild(li);
                });
            } else {
                categoryDropdown.innerHTML = '<li>Không có danh mục</li>';
            }
        }

        // Render in category section (if exists)
        if (categoryList) {
            categoryList.innerHTML = '';
            if (categories.length > 0) {
                categories.forEach((category, index) => {
                    const categoryItem = document.createElement('div');
                    categoryItem.classList.add('category-item');
                    categoryItem.innerHTML = `
                        <div class="category-icon">
                            <span>${category.ten_danh_muc.charAt(0).toUpperCase()}</span>
                        </div>
                        <div class="category-content">
                            <h3>${category.ten_danh_muc}</h3>
                            <span class="category-arrow">→</span>
                        </div>
                    `;
                    categoryItem.addEventListener('click', () => {
                        console.log('Category clicked:', category.ten_danh_muc);
                    });
                    categoryList.appendChild(categoryItem);
                });
            } else {
                categoryList.innerHTML = '<div class="empty-state"><p>Không có danh mục nào.</p></div>';
            }
        }
    } catch (error) {
        console.error('Error fetching categories:', error);
        if (categoryDropdown) {
            categoryDropdown.innerHTML = '<li>Lỗi tải danh mục</li>';
        }
        if (categoryList) {
            categoryList.innerHTML = '<div class="empty-state"><p>Không thể tải danh mục.</p></div>';
        }
    }
}

// Function to format currency
function formatPrice(price) {
    if (!price) return '0';
    return Number(price).toLocaleString('vi-VN');
}

// Function to convert Google Drive URL to direct image URL
function convertGoogleDriveUrl(url) {
    if (!url || !url.trim()) return null;
    
    const trimmedUrl = url.trim();
    
    // Check if it's a Google Drive URL (multiple formats)
    // Format 1: https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    // Format 2: https://drive.google.com/open?id=FILE_ID
    // Format 3: https://drive.google.com/uc?id=FILE_ID (already direct)
    
    let fileId = null;
    
    // Try format 1
    const match1 = trimmedUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match1) {
        fileId = match1[1];
    } else {
        // Try format 2
        const match2 = trimmedUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
        if (match2) {
            fileId = match2[1];
        } else {
            // Try format 3 (already direct)
            const match3 = trimmedUrl.match(/drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/);
            if (match3) {
                // Already a direct URL, return as is
                return trimmedUrl;
            }
        }
    }
    
    if (fileId) {
        // Convert to direct image URL
        return `https://drive.google.com/uc?export=view&id=${fileId}`;
    }
    
    // If not Google Drive URL, return as is
    return trimmedUrl;
}

// Function to fetch products from the backend and render them
async function fetchAndRenderProducts() {
    const productList = document.querySelector('.product-list');
    productList.innerHTML = '<div class="loading"><p>Đang tải sản phẩm...</p></div>';
    try {
        console.log('Fetching products from:', `${API_BASE}/api/products`);
        const response = await fetch(`${API_BASE}/api/products`);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const products = await response.json();
        console.log('Products received:', products.length, 'items');
        console.log('Sample product:', products[0]);

        // Lưu cache để dùng cho chức năng giỏ hàng
        PRODUCTS_CACHE = products;

        productList.innerHTML = ''; // Clear loading message
        if (products.length > 0) {
            products.forEach(product => {
                // Validate product has ID
                if (!product.id) {
                    console.error('Product missing ID:', product);
                    return;
                }
                
                const productItem = document.createElement('div');
                productItem.classList.add('product-item');
                let imgSrc = 'https://via.placeholder.com/300x300/2c3e50/ffffff?text=' + encodeURIComponent(product.ten_san_pham || 'No Name');
                
                // Debug: log the image URL
                if (product.hinh_anh && product.hinh_anh.trim() !== '') {
                    console.log('Original image URL:', product.hinh_anh);
                    const convertedUrl = convertGoogleDriveUrl(product.hinh_anh);
                    console.log('Converted image URL:', convertedUrl);
                    imgSrc = convertedUrl || product.hinh_anh;
                } else {
                    console.log('No image URL for product:', product.ten_san_pham);
                }
                
                const hasSale = product.gia_khuyen_mai && product.gia_khuyen_mai > 0;
                const displayPrice = hasSale ? product.gia_khuyen_mai : product.gia_niem_yet;
                const originalPrice = hasSale ? product.gia_niem_yet : null;
                
                // Ensure product ID is a valid number/string
                const productId = product.id ? String(product.id) : '';
                console.log(`Rendering product: ${product.ten_san_pham} (ID: ${productId})`);
                
                productItem.innerHTML = `
                    <div class="product-image-wrapper">
                        <img src="${imgSrc}" alt="${product.ten_san_pham || 'Product'}" 
                             onerror="console.error('Image failed to load:', this.src); this.src='https://via.placeholder.com/300x300/2c3e50/ffffff?text=No+Image'"
                             onload="console.log('Image loaded successfully:', this.src)">
                        ${hasSale ? '<span class="sale-badge">Giảm giá</span>' : ''}
                    </div>
                    <div class="product-info">
                        <h3 class="product-name">${product.ten_san_pham || 'Tên sản phẩm'}</h3>
                        <div class="product-price-wrapper">
                            ${originalPrice ? `<span class="original-price">${formatPrice(originalPrice)} đ</span>` : ''}
                            <span class="current-price">${formatPrice(displayPrice)} đ</span>
                        </div>
                        <div class="product-actions">
                            <button class="btn-view-detail" data-product-id="${productId}">Xem chi tiết</button>
                            <button class="btn-add-cart" data-product-id="${productId}">Thêm vào giỏ</button>
                        </div>
                    </div>
                `;
                productList.appendChild(productItem);
            });
        } else {
            productList.innerHTML = '<div class="empty-state"><p>Không có sản phẩm nào.</p></div>';
        }
    } catch (error) {
        console.error('Error fetching products:', error);
        productList.innerHTML = '<div class="empty-state"><p>Không thể tải sản phẩm.</p></div>';
    }
}

// --- Authentication Logic ---
const loginModal = document.getElementById('login-modal');
const registerModal = document.getElementById('register-modal');

const loginBtn = document.getElementById('login-btn');
const registerBtn = document.getElementById('register-btn');
const logoutBtn = document.getElementById('logout-btn'); // Assuming a logout button will be added later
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

const navLinks = document.querySelector('.nav-links');

// Utility function to show messages
function showAuthMessage(element, message, type) {
    element.textContent = message;
    element.className = 'auth-message ' + type; // success or error
    element.style.display = 'block';
}

function clearAuthMessage(element) {
    element.textContent = '';
    element.className = 'auth-message';
    element.style.display = 'none';
}

// Open/Close Modals
function openModal(modal) {
    modal.style.display = 'block';
    clearAuthMessage(loginMessage);
    clearAuthMessage(registerMessage);
}

function closeModal(modal) {
    modal.style.display = 'none';
    modal.querySelector('form').reset(); // Clear form fields
    clearAuthMessage(loginMessage);
    clearAuthMessage(registerMessage);
}

// Event Listeners for Modals
loginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openModal(loginModal);
});

registerBtn.addEventListener('click', (e) => {
    e.preventDefault();
    openModal(registerModal);
});

loginCloseBtn.addEventListener('click', () => closeModal(loginModal));
registerCloseBtn.addEventListener('click', () => closeModal(registerModal));

window.addEventListener('click', (event) => {
    if (event.target == loginModal) {
        closeModal(loginModal);
    }
    if (event.target == registerModal) {
        closeModal(registerModal);
    }
});

showRegisterFromLogin.addEventListener('click', (e) => {
    e.preventDefault();
    closeModal(loginModal);
    openModal(registerModal);
});

showLoginFromRegister.addEventListener('click', (e) => {
    e.preventDefault();
    closeModal(registerModal);
    openModal(loginModal);
});

// Handle Registration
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

// Handle Login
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

// Update UI based on authentication status
function updateAuthUI() {
    const user = JSON.parse(localStorage.getItem('user'));
    const authButtons = document.querySelectorAll('.nav-links .auth-buttons');

    if (user) {
        // User is logged in
        authButtons.forEach(btn => btn.style.display = 'none');
        if (userMenu) {
            userName.textContent = user.ho_ten || 'User';
            userEmail.textContent = user.email || '';
            userAdminLink.style.display = isAdmin(user) ? 'block' : 'none';
            userMenu.style.display = 'inline-block';
        }
    } else {
        // User is logged out
        authButtons.forEach(btn => btn.style.display = 'inline');
        if (userMenu) userMenu.style.display = 'none';
    }
}

// Handle Logout
function handleLogout(e) {
    e.preventDefault();
    localStorage.removeItem('user');
    updateAuthUI();
    showAuthMessage(loginMessage, 'Bạn đã đăng xuất.', 'success'); // Optional: show message after logout
    openModal(loginModal); // Optional: show login modal after logout
}

// Call fetch and render functions and update UI when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    fetchAndRenderCategories();
    fetchAndRenderProducts();
    updateAuthUI();
    
    // User menu dropdown toggle
    if (userMenuToggle && userDropdown) {
        userMenuToggle.addEventListener('click', (e) => {
            e.preventDefault();
            userDropdown.classList.toggle('open');
        });
        window.addEventListener('click', (e) => {
            if (!userMenu.contains(e.target)) {
                userDropdown.classList.remove('open');
            }
        });
    }
    
    // Logout button event listener
    if (logoutLink) {
        logoutLink.addEventListener('click', handleLogout);
    }
    
    // Event delegation for product buttons (since they're created dynamically)
    document.addEventListener('click', (e) => {
        // Check if clicked element is button or inside button
        const btnViewDetail = e.target.closest('.btn-view-detail');
        const btnAddCart = e.target.closest('.btn-add-cart');
        
        if (btnViewDetail) {
            const productId = btnViewDetail.getAttribute('data-product-id');
            console.log('=== View Detail Button Clicked ===');
            console.log('Button element:', btnViewDetail);
            console.log('Product ID from data attribute:', productId);
            console.log('Product ID type:', typeof productId);
            
            if (productId && productId.trim() !== '') {
                const detailUrl = `chitiet.html?id=${encodeURIComponent(productId.trim())}`;
                console.log('Navigating to:', detailUrl);
                window.location.href = detailUrl;
            } else {
                console.error('Product ID not found or empty on button');
                alert('Lỗi: Không tìm thấy ID sản phẩm. Vui lòng thử lại.');
            }
        }
        if (btnAddCart) {
            const productId = btnAddCart.getAttribute('data-product-id');
            if (productId) {
                const product = PRODUCTS_CACHE.find(p => String(p.id) === String(productId));
                if (!product) {
                    alert('Không tìm thấy thông tin sản phẩm, vui lòng tải lại trang.');
                    return;
                }
                addToCartItem(product, 1);
                alert('Đã thêm sản phẩm vào giỏ hàng!');
            }
        }
    });
});
