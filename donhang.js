function formatCurrency(value) {
    if (value === null || value === undefined) return '0 đ';
    return Number(value).toLocaleString('vi-VN') + ' đ';
}

function renderOrderList(orders) {
    const container = document.getElementById('orders-list');
    const emptyEl = document.getElementById('orders-empty');
    if (!container || !emptyEl) return;

    if (!orders.length) {
        emptyEl.style.display = 'block';
        container.innerHTML = '';
        return;
    }

    emptyEl.style.display = 'none';
    container.innerHTML = '';

    orders.forEach(order => {
        const card = document.createElement('div');
        card.className = 'card order-card';

        const status = order.trang_thai || order.trang_thai_id || '';
        const pttt = order.phuong_thuc || order.phuong_thuc_id || '';
        const ngayDat = order.ngay_dat || '';

        const itemsHtml = (order.items || []).map(it => `
            <tr>
                <td>${it.ten_san_pham || 'Sản phẩm'}</td>
                <td>${it.so_luong || 0}</td>
                <td>${formatCurrency(it.don_gia || 0)}</td>
                <td>${formatCurrency(it.thanh_tien || 0)}</td>
            </tr>
        `).join('');

        card.innerHTML = `
            <div class="order-head">
                <div>
                    <div class="order-code">Mã đơn: ${order.ma_don_hang}</div>
                    <div class="order-meta">Ngày đặt: ${ngayDat}</div>
                    <div class="order-meta">PTTT: ${pttt}</div>
                </div>
                <div class="order-status">
                    Trạng thái: <span class="badge">${status}</span>
                </div>
            </div>
            <div class="order-body">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Sản phẩm</th>
                            <th>Số lượng</th>
                            <th>Đơn giá</th>
                            <th>Thành tiền</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsHtml}
                    </tbody>
                </table>
            </div>
            <div class="order-total">
                Tổng thanh toán: <strong>${formatCurrency(order.tong_tien_thanh_toan)}</strong>
            </div>
        `;

        container.appendChild(card);
    });
}

async function loadMyOrders() {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
        alert('Vui lòng đăng nhập để xem đơn hàng.');
        window.location.href = 'index.html';
        return;
    }
    const user = JSON.parse(userStr);
    try {
        const res = await fetch(`${API_BASE}/api/my-orders?user_id=${user.id}`);
        const data = await res.json();
        if (!res.ok) {
            alert(data.message || 'Không tải được đơn hàng.');
            return;
        }
        renderOrderList(data);
    } catch (err) {
        console.error('Lỗi tải đơn hàng:', err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadMyOrders();
});


