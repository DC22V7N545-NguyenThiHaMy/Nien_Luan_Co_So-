// Dùng lại định dạng tiền
function formatCurrency(value) {
    if (value === null || value === undefined) return '0 đ';
    return Number(value).toLocaleString('vi-VN') + ' đ';
}

function checkoutGetCart() {
    try {
        const raw = localStorage.getItem('cart');
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        console.error('Không đọc được giỏ hàng từ localStorage:', e);
        return [];
    }
}

function showCheckoutMessage(msg, type = 'success') {
    const el = document.getElementById('checkout-message');
    if (!el) return;
    el.textContent = msg;
    el.className = `auth-message ${type === 'error' ? 'error' : 'success'}`;
    el.style.display = 'block';
}

function renderCheckoutCart() {
    const cart = checkoutGetCart();
    const emptyEl = document.getElementById('checkout-empty');
    const wrapperEl = document.getElementById('checkout-wrapper');
    const tbody = document.getElementById('checkout-cart-body');
    const totalEl = document.getElementById('checkout-total');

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

    cart.forEach(item => {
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
            <td style="text-align:center;">${item.so_luong || 0}</td>
            <td>${formatCurrency(lineTotal)}</td>
        `;

        tbody.appendChild(row);
    });

    totalEl.textContent = formatCurrency(total);
}

async function submitCheckout(e) {
    e.preventDefault();
    const cart = checkoutGetCart();
    if (!cart.length) {
        alert('Giỏ hàng trống, không thể đặt hàng.');
        return;
    }

    const userStr = localStorage.getItem('user');
    if (!userStr) {
        alert('Vui lòng đăng nhập trước khi đặt hàng.');
        return;
    }
    const user = JSON.parse(userStr);

    const ho_ten_nguoi_nhan = document.getElementById('checkout-fullname').value.trim();
    const so_dien_thoai_nguoi_nhan = document.getElementById('checkout-phone').value.trim();
    const dia_chi_giao_hang = document.getElementById('checkout-address').value.trim();
    const ghi_chu = document.getElementById('checkout-note').value.trim();
    const phuong_thuc_id = parseInt(document.getElementById('checkout-payment').value || '1', 10);

    if (!ho_ten_nguoi_nhan || !so_dien_thoai_nguoi_nhan || !dia_chi_giao_hang) {
        showCheckoutMessage('Vui lòng điền đầy đủ thông tin người nhận.', 'error');
        return;
    }

    const payload = {
        nguoi_dung_id: user.id,
        ho_ten_nguoi_nhan,
        so_dien_thoai_nguoi_nhan,
        dia_chi_giao_hang,
        ghi_chu,
        phuong_thuc_id,
        items: cart.map(item => ({
            san_pham_id: parseInt(item.id, 10),
            so_luong: item.so_luong || 1
        }))
    };

    try {
        const res = await fetch(`${API_BASE}/api/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) {
            showCheckoutMessage(data.message || 'Đặt hàng thất bại.', 'error');
            return;
        }
        localStorage.removeItem('cart');
        renderCheckoutCart();
        showCheckoutMessage(`Đặt hàng thành công. Mã đơn: ${data.ma_don_hang || ''}`, 'success');
    } catch (err) {
        console.error('Lỗi đặt hàng:', err);
        showCheckoutMessage('Lỗi kết nối. Vui lòng thử lại.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    try {
        renderCheckoutCart();
        const form = document.getElementById('checkout-form');
        if (form) {
            form.addEventListener('submit', submitCheckout);
        }
    } catch (e) {
        console.error('Lỗi khởi tạo trang thanh toán:', e);
    }
});


