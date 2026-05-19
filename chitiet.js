// Backend API base URL
// Dùng lại API_BASE nếu đã được khai báo ở file khác (auth-handler.js),
// tránh lỗi "Identifier 'API_BASE' has already been declared" trên trang chi tiết.
// Nếu chưa có, gán mặc định là 127.0.0.1:8000.
const DETAIL_API_BASE = typeof API_BASE !== 'undefined' ? API_BASE : 'http://127.0.0.1:8000';

// Function to get URL parameter
function getUrlParameter(name) {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get(name);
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
    let fileId = null;
    
    // Try format 1: https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    const match1 = trimmedUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match1) {
        fileId = match1[1];
    } else {
        // Try format 2: https://drive.google.com/open?id=FILE_ID
        const match2 = trimmedUrl.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/);
        if (match2) {
            fileId = match2[1];
        } else {
            // Try format 3 (already direct)
            const match3 = trimmedUrl.match(/drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/);
            if (match3) {
                return trimmedUrl;
            }
        }
    }
    
    if (fileId) {
        return `https://drive.google.com/uc?export=view&id=${fileId}`;
    }
    
    return trimmedUrl;
}

// Function to fetch and display product details
async function loadProductDetails() {
    console.log('=== loadProductDetails called ===');
    
    const productId = getUrlParameter('id');
    const loadingEl = document.getElementById('loading');
    const notFoundEl = document.getElementById('product-not-found');
    const productWrapper = document.getElementById('product-detail-wrapper');
    
    console.log('Product ID from URL:', productId);
    console.log('Elements found:', {
        loading: !!loadingEl,
        notFound: !!notFoundEl,
        wrapper: !!productWrapper
    });
    
    if (!loadingEl || !notFoundEl || !productWrapper) {
        console.error('Required DOM elements not found!');
        alert('Lỗi: Không tìm thấy các phần tử cần thiết trên trang. Vui lòng tải lại trang.');
        return;
    }
    
    if (!productId) {
        console.error('No product ID found in URL');
        loadingEl.style.display = 'none';
        notFoundEl.style.display = 'block';
        return;
    }
    
    try {
        // First, test if API base is reachable
        console.log('Testing API connectivity...');
        try {
            const testResponse = await fetch(`${DETAIL_API_BASE}/api/products`, { method: 'GET' });
            console.log('API base test - Status:', testResponse.status);
        } catch (testError) {
            console.warn('API base test failed:', testError);
            console.warn('This might indicate backend is not running or CORS issue');
        }
        
        // Try different URL formats in case backend is configured differently
        const urlFormats = [
            `${DETAIL_API_BASE}/api/products/${productId}`,
            `${DETAIL_API_BASE}/backend/index.php/api/products/${productId}`,
            `${DETAIL_API_BASE}/backend/api/products/${productId}`
        ];
        
        let response;
        let lastError;
        let apiUrl = urlFormats[0];
        
        for (const url of urlFormats) {
            try {
                console.log('Trying URL:', url);
                apiUrl = url;
                response = await fetch(url);
                
                // If we get a successful response (200-299) or a specific error (not 404), use this URL
                if (response.status >= 200 && response.status < 300) {
                    console.log('Success! Using URL:', url);
                    break;
                } else if (response.status === 404) {
                    // 404 means endpoint not found, try next URL
                    console.log('404 Not Found, trying next URL format...');
                    if (url === urlFormats[urlFormats.length - 1]) {
                        // Last URL, use it anyway
                        break;
                    }
                    continue;
                } else {
                    // Other error (400, 500, etc.) - endpoint exists but has error, use this URL
                    console.log('Got response with status', response.status, '- using this URL');
                    break;
                }
            } catch (fetchError) {
                console.warn('Failed to fetch from:', url, fetchError);
                lastError = fetchError;
                // Continue to next URL
                continue;
            }
        }
        
        if (!response) {
            throw lastError || new Error('All URL formats failed. Please check if backend server is running.');
        }
        
        console.log('Response status:', response.status, response.statusText);
        console.log('Response URL:', response.url);
        
        if (!response.ok) {
            if (response.status === 404) {
                console.log('Product not found (404)');
                loadingEl.style.display = 'none';
                notFoundEl.style.display = 'block';
                return;
            }
            const errorText = await response.text();
            console.error('HTTP error response:', errorText);
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const contentType = response.headers.get('content-type');
        console.log('Response content-type:', contentType);
        
        // Parse JSON directly - fetch will handle it
        let product;
        try {
            product = await response.json();
            console.log('Product data received:', product);
        } catch (parseError) {
            // If JSON parsing fails, try to get text to see what we got
            const responseText = await response.text();
            console.error('Failed to parse JSON:', parseError);
            console.error('Response text that failed to parse:', responseText);
            throw new Error('Failed to parse JSON response: ' + parseError.message + '. Response: ' + responseText.substring(0, 200));
        }
        
        // Hide loading, show product
        console.log('Hiding loading, showing product wrapper');
        if (loadingEl) loadingEl.style.display = 'none';
        if (productWrapper) {
            productWrapper.style.display = 'grid';
            console.log('Product wrapper displayed');
        } else {
            console.error('Product wrapper element not found!');
        }
        
        // Update breadcrumb
        const breadcrumbName = document.getElementById('breadcrumb-product-name');
        if (breadcrumbName) {
            breadcrumbName.textContent = product.ten_san_pham || 'Chi tiết';
        }
        
        // Set product title
        const titleEl = document.getElementById('product-title');
        if (titleEl) titleEl.textContent = product.ten_san_pham || 'Tên sản phẩm';
        
        // Set product code
        const codeEl = document.getElementById('product-code');
        if (codeEl) codeEl.textContent = product.ma_san_pham || 'N/A';
        
        // Set category
        const categoryEl = document.getElementById('product-category');
        if (categoryEl) categoryEl.textContent = product.ten_danh_muc || 'Chưa phân loại';
        
        // Set brand and material
        const brandEl = document.getElementById('product-brand');
        const materialEl = document.getElementById('product-material');
        if (product.thuong_hieu) {
            brandEl.textContent = `Thương hiệu: ${product.thuong_hieu}`;
        } else {
            brandEl.style.display = 'none';
        }
        if (product.chat_lieu) {
            materialEl.textContent = `Chất liệu: ${product.chat_lieu}`;
        } else {
            materialEl.style.display = 'none';
        }
        
        // Set stock info
        const stockInfoEl = document.getElementById('stock-info');
        if (stockInfoEl) {
            if (product.so_luong_ton > 0) {
                stockInfoEl.textContent = `Còn hàng (${product.so_luong_ton} sản phẩm)`;
                stockInfoEl.className = 'stock-info in-stock';
            } else {
                stockInfoEl.textContent = 'Hết hàng';
                stockInfoEl.className = 'stock-info out-of-stock';
            }
        }
        
        // Set prices
        const hasSale = product.gia_khuyen_mai && product.gia_khuyen_mai > 0;
        const displayPrice = hasSale ? product.gia_khuyen_mai : product.gia_niem_yet;
        const originalPrice = hasSale ? product.gia_niem_yet : null;
        
        const priceEl = document.getElementById('product-price');
        if (priceEl) priceEl.textContent = `${formatPrice(displayPrice)} đ`;
        
        const originalPriceEl = document.getElementById('product-original-price');
        const saleBadgeEl = document.getElementById('sale-badge');
        
        if (originalPrice && originalPriceEl && saleBadgeEl) {
            originalPriceEl.textContent = `${formatPrice(originalPrice)} đ`;
            originalPriceEl.style.display = 'inline-block';
            saleBadgeEl.style.display = 'inline-block';
        } else {
            if (originalPriceEl) originalPriceEl.style.display = 'none';
            if (saleBadgeEl) saleBadgeEl.style.display = 'none';
        }
        
        // Set descriptions
        const shortDescEl = document.getElementById('product-short-description');
        const fullDescEl = document.getElementById('product-full-description');
        
        if (shortDescEl) {
            if (product.mo_ta_ngan) {
                shortDescEl.innerHTML = `<p><strong>Mô tả ngắn:</strong> ${product.mo_ta_ngan}</p>`;
                shortDescEl.style.display = 'block';
            } else {
                shortDescEl.style.display = 'none';
            }
        }
        
        if (fullDescEl) {
            if (product.mo_ta_chi_tiet) {
                fullDescEl.innerHTML = `<p><strong>Mô tả chi tiết:</strong></p><p>${product.mo_ta_chi_tiet}</p>`;
                fullDescEl.style.display = 'block';
            } else {
                fullDescEl.style.display = 'none';
            }
        }
        
        // Handle images
        const mainImageEl = document.getElementById('main-product-image');
        const thumbnailContainer = document.getElementById('thumbnail-images');
        
        let images = [];
        if (product.hinh_anh_list && product.hinh_anh_list.length > 0) {
            images = product.hinh_anh_list;
        } else if (product.hinh_anh) {
            images = [product.hinh_anh];
        }
        
        if (mainImageEl) {
            if (images.length > 0) {
                // Set main image
                const mainImageUrl = convertGoogleDriveUrl(images[0]);
                mainImageEl.src = mainImageUrl || images[0];
                mainImageEl.alt = product.ten_san_pham || 'Product Image';
                mainImageEl.onerror = function() {
                    this.src = 'https://via.placeholder.com/500x500/2c3e50/ffffff?text=No+Image';
                };
                
                // Create thumbnails
                if (thumbnailContainer) {
                    thumbnailContainer.innerHTML = '';
                    images.forEach((imgUrl, index) => {
                        const thumbnail = document.createElement('div');
                        thumbnail.className = 'thumbnail-item' + (index === 0 ? ' active' : '');
                        const convertedUrl = convertGoogleDriveUrl(imgUrl);
                        thumbnail.innerHTML = `<img src="${convertedUrl || imgUrl}" alt="Thumbnail ${index + 1}">`;
                        thumbnail.addEventListener('click', () => {
                            // Update main image
                            if (mainImageEl) mainImageEl.src = convertedUrl || imgUrl;
                            // Update active thumbnail
                            document.querySelectorAll('.thumbnail-item').forEach(item => {
                                item.classList.remove('active');
                            });
                            thumbnail.classList.add('active');
                        });
                        thumbnailContainer.appendChild(thumbnail);
                    });
                }
            } else {
                // No images, use placeholder
                mainImageEl.src = 'https://via.placeholder.com/500x500/2c3e50/ffffff?text=No+Image';
                mainImageEl.alt = 'No Image';
            }
        }
        
        // Add to cart button
        const addToCartBtn = document.getElementById('btn-add-to-cart');
        if (addToCartBtn) {
            addToCartBtn.addEventListener('click', () => {
                if (product.so_luong_ton <= 0) {
                    alert('Sản phẩm đã hết hàng!');
                    return;
                }
                // Dùng lại logic giỏ hàng từ trang chính nếu có,
                // nếu không thì tự lưu đơn giản vào localStorage.
                if (typeof addToCartItem === 'function') {
                    addToCartItem(product, 1);
                } else {
                    try {
                        const raw = localStorage.getItem('cart');
                        const cart = raw ? JSON.parse(raw) : [];
                        const id = String(product.id);
                        const existing = cart.find(item => String(item.id) === id);
                        if (existing) {
                            existing.so_luong += 1;
                        } else {
                            cart.push({
                                id: id,
                                ten_san_pham: product.ten_san_pham || 'Sản phẩm',
                                gia: product.gia_khuyen_mai && product.gia_khuyen_mai > 0 ? product.gia_khuyen_mai : product.gia_niem_yet,
                                hinh_anh: product.hinh_anh || null,
                                so_luong: 1,
                                so_luong_ton: product.so_luong_ton ?? null
                            });
                        }
                        localStorage.setItem('cart', JSON.stringify(cart));
                    } catch (e) {
                        console.error('Lỗi lưu giỏ hàng ở trang chi tiết:', e);
                    }
                }
                alert('Đã thêm sản phẩm vào giỏ hàng!');
            });
        }
        
    } catch (error) {
        console.error('Error loading product details:', error);
        console.error('Error details:', {
            message: error.message,
            stack: error.stack,
            name: error.name
        });
        
        // Show error message to user
        loadingEl.style.display = 'none';
        if (notFoundEl) {
            notFoundEl.innerHTML = `
                <h2>Lỗi tải thông tin sản phẩm</h2>
                <p>Không thể tải thông tin sản phẩm. Vui lòng thử lại sau.</p>
                <p style="color: #999; font-size: 0.9em;">Chi tiết lỗi: ${error.message}</p>
                <a href="index.html" class="btn" style="margin-top: 20px;">Quay về trang chủ</a>
            `;
            notFoundEl.style.display = 'block';
        }
    }
}

// Load product details when page loads
console.log('chitiet.js script loaded');
console.log('Current readyState:', document.readyState);
console.log('API BASE (detail):', DETAIL_API_BASE);

function initProductDetail() {
    console.log('initProductDetail called, readyState:', document.readyState);
    try {
        loadProductDetails();
    } catch (error) {
        console.error('Error in initProductDetail:', error);
        const loadingEl = document.getElementById('loading');
        const notFoundEl = document.getElementById('product-not-found');
        if (loadingEl) loadingEl.style.display = 'none';
        if (notFoundEl) {
            notFoundEl.innerHTML = `
                <h2>Lỗi khởi tạo</h2>
                <p>Đã xảy ra lỗi khi khởi tạo trang. Vui lòng tải lại.</p>
                <p style="color: #999; font-size: 0.9em;">${error.message}</p>
                <a href="index.html" class="btn" style="margin-top: 20px;">Quay về trang chủ</a>
            `;
            notFoundEl.style.display = 'block';
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('chitiet.js: DOMContentLoaded event fired');
    initProductDetail();
});

// Also try to load if DOM is already loaded
if (document.readyState === 'loading') {
    console.log('chitiet.js: DOM is still loading, waiting for DOMContentLoaded');
} else {
    console.log('chitiet.js: DOM already loaded, calling initProductDetail immediately');
    // Use setTimeout to ensure all scripts are loaded
    setTimeout(initProductDetail, 100);
}
