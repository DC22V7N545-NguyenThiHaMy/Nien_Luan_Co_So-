// Dùng chung format tiền
function formatCurrency(value) {
    if (value === null || value === undefined) return '0 đ';
    return Number(value).toLocaleString('vi-VN') + ' đ';
}

// Helpers giỏ hàng (đọc từ localStorage)
function cartGet() {
    try {
        const raw = localStorage.getItem('cart');
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error('Không đọc được giỏ hàng từ localStorage:', e);
        return [];
    }
}

function cartSave(cart) {
    try {
        localStorage.setItem('cart', JSON.stringify(cart));
    } catch (e) {
        console.error('Không lưu được giỏ hàng vào localStorage:', e);
    }
}

function renderCart() {
    const cart = cartGet();
    const emptyEl = document.getElementById('cart-empty');
    const wrapperEl = document.getElementById('cart-wrapper');
    const tbody = document.getElementById('cart-table-body');
    const totalEl = document.getElementById('cart-total');

    if (!tbody || !emptyEl || !wrapperEl || !totalEl) return;

    if (!cart.length) {
        emptyEl.style.display = 'block';
        wrapperEl.style.display = 'none';
        totalEl.textContent = '0 đ';
        return;
    }

    emptyEl.style.display = 'none';
    wrapperEl.style.display = 'block';

    tbody.innerHTML = '';
    let total = 0;

    cart.forEach((item, index) => {
        const row = document.createElement('tr');
        const lineTotal = (item.gia || 0) * (item.so_luong || 0);
        total += lineTotal;

        row.innerHTML = `
            <td>
                <div style="display:flex; align-items:center; gap:10px;">
                    ${item.hinh_anh ? `<img src="${item.hinh_anh}" alt="${item.ten_san_pham}" style="width:50px;height:50px;object-fit:cover;border-radius:4px;">` : ''}
                    <span>${item.ten_san_pham || 'Sản phẩm'}</span>
                </div>
            </td>
            <td>${formatCurrency(item.gia || 0)}</td>
            <td>
                <div style="display:flex; align-items:center; gap:6px; justify-content:center;">
                    <button class="btn btn-small btn-light" data-action="dec" data-index="${index}">-</button>
                    <span>${item.so_luong || 0}</span>
                    <button class="btn btn-small btn-light" data-action="inc" data-index="${index}">+</button>
                </div>
            </td>
            <td>${formatCurrency(lineTotal)}</td>
            <td>
                <button class="btn btn-small btn-danger" data-action="remove" data-index="${index}">Xóa</button>
            </td>
        `;

        tbody.appendChild(row);
    });

    totalEl.textContent = formatCurrency(total);
}

function handleCartClick(e) {
    const btn = e.target.closest('button');
    if (!btn) return;

    const action = btn.dataset.action;
    const index = parseInt(btn.dataset.index, 10);

    if (Number.isNaN(index)) return;

    const cart = cartGet();
    const item = cart[index];
    if (!item) return;

    if (action === 'inc') {
        const maxQty = item.so_luong_ton && item.so_luong_ton > 0 ? item.so_luong_ton : Infinity;
        if (item.so_luong < maxQty) {
            item.so_luong += 1;
        }
    } else if (action === 'dec') {
        item.so_luong -= 1;
        if (item.so_luong <= 0) {
            cart.splice(index, 1);
        }
    } else if (action === 'remove') {
        cart.splice(index, 1);
    }

    cartSave(cart);
    renderCart();
}

document.addEventListener('DOMContentLoaded', () => {
    // Dùng lại auth-handler.js để xử lý đăng nhập/đăng xuất + menu user
    try {
        renderCart();
        const tbody = document.getElementById('cart-table-body');
        if (tbody) {
            tbody.addEventListener('click', handleCartClick);
        }
        const goCheckoutBtn = document.getElementById('btn-go-checkout');
        if (goCheckoutBtn) {
            goCheckoutBtn.addEventListener('click', () => {
                const cart = cartGet();
                if (!cart.length) {
                    alert('Giỏ hàng trống, không thể thanh toán.');
                    return;
                }
                window.location.href = 'thanhtoan.html';
            });
        }
    } catch (e) {
        console.error('Lỗi khởi tạo trang giỏ hàng:', e);
    }
});


