<?php
header("Access-Control-Allow-Origin: *");
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

// Handle OPTIONS request for CORS preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

// Database connection parameters
$servername = "127.0.0.1";
$username = "root"; // Replace with your MySQL username
$password = "12345";     // Replace with your MySQL password
$dbname = "cua_hang_trang_suc"; // Your database name from cua_hang_trang_suc.sql

// Create connection
$conn = new mysqli($servername, $username, $password, $dbname);
$conn->set_charset("utf8mb4");

// Check connection
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(array("message" => "Database connection failed: " . $conn->connect_error));
    exit();
}

// Seed a default admin account if it does not exist
function seedDefaultAdmin($conn) {
    $email = 'admin@gmail.com';
    $phone = '0000000000';
    $stmt = $conn->prepare("SELECT id FROM nguoi_dung WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $stmt->store_result();
    $exists = $stmt->num_rows > 0;
    $stmt->close();
    if ($exists) {
        return;
    }
    $hashed = password_hash('admin', PASSWORD_DEFAULT);
    $stmt = $conn->prepare("INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau, vai_tro_id) VALUES (?, ?, ?, ?, ?)");
    $ho_ten = 'Admin';
    $role = 2; // ADMIN
    $stmt->bind_param("ssssi", $ho_ten, $email, $phone, $hashed, $role);
    $stmt->execute();
    $stmt->close();
}

seedDefaultAdmin($conn);

// Seed default payment method (COD) if none exists
function seedDefaultPaymentMethod($conn) {
    $res = $conn->query("SELECT id FROM phuong_thuc_thanh_toan LIMIT 1");
    if ($res && $res->num_rows > 0) {
        return;
    }
    $stmt = $conn->prepare("INSERT INTO phuong_thuc_thanh_toan (ten_hien_thi, mo_ta) VALUES ('COD', 'Thanh toán khi nhận hàng')");
    if ($stmt) {
        $stmt->execute();
        $stmt->close();
    }
}

seedDefaultPaymentMethod($conn);

function respond_error($conn, $code, $message) {
    http_response_code($code);
    echo json_encode(array("message" => $message));
    if ($conn) {
        $conn->close();
    }
    exit();
}

// Get the requested URL path
$requestUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Remove query string if present
if (isset($_SERVER['QUERY_STRING']) && !empty($_SERVER['QUERY_STRING'])) {
    // Query string is already removed by parse_url
}

// Handle PATH_INFO first (more reliable)
if (isset($_SERVER['PATH_INFO']) && !empty($_SERVER['PATH_INFO'])) {
    $requestUri = $_SERVER['PATH_INFO'];
} else {
    // Remove the base path of the backend script itself
    $scriptName = $_SERVER['SCRIPT_NAME'];
    $basePath = dirname($scriptName); // Get directory path
    
    // If request URI starts with script name, remove it
    if (strpos($requestUri, $scriptName) === 0) {
        $requestUri = substr($requestUri, strlen($scriptName));
    } 
    // If request URI starts with base path, remove it
    elseif ($basePath !== '/' && strpos($requestUri, $basePath) === 0) {
        $requestUri = substr($requestUri, strlen($basePath));
    }
    
    // Remove index.php if still present
    if (strpos($requestUri, '/index.php') === 0) {
        $requestUri = substr($requestUri, strlen('/index.php'));
    } elseif (strpos($requestUri, 'index.php') === 0) {
        $requestUri = substr($requestUri, strlen('index.php'));
    }
}

// Ensure a leading slash and remove trailing slash
$requestUri = '/' . trim($requestUri, '/');

// Get request method
$method = $_SERVER['REQUEST_METHOD'];

// Handle /api/users/{id}
if (preg_match('#^/api/users/(\d+)$#', $requestUri, $matches)) {
    $userId = intval($matches[1]);
    if ($method === 'GET') {
        $stmt = $conn->prepare("SELECT id, ho_ten, email, so_dien_thoai, vai_tro_id, trang_thai, ngay_tao FROM nguoi_dung WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("i", $userId);
        $stmt->execute();
        $result = $stmt->get_result();
        if ($result->num_rows === 1) {
            echo json_encode($result->fetch_assoc());
        } else {
            http_response_code(404);
            echo json_encode(array("message" => "User not found"));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'PUT') {
        $data = json_decode(file_get_contents("php://input"), true);
        $ho_ten = $data['ho_ten'] ?? '';
        $email = $data['email'] ?? '';
        $so_dien_thoai = $data['so_dien_thoai'] ?? '';
        $vai_tro_id = isset($data['vai_tro_id']) ? intval($data['vai_tro_id']) : 1;
        $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
        $mat_khau = $data['mat_khau'] ?? '';

        if (empty($ho_ten) || empty($email) || empty($so_dien_thoai)) {
            respond_error($conn, 400, "Vui lòng điền đầy đủ thông tin.");
        }

        // unique email/phone except current
        $stmt = $conn->prepare("SELECT id FROM nguoi_dung WHERE (email = ? OR so_dien_thoai = ?) AND id <> ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("ssi", $email, $so_dien_thoai, $userId);
        $stmt->execute();
        $stmt->store_result();
        if ($stmt->num_rows > 0) {
            $stmt->close();
            respond_error($conn, 409, "Email hoặc số điện thoại đã tồn tại.");
        }
        $stmt->close();

        if (!empty($mat_khau)) {
            $hashed = password_hash($mat_khau, PASSWORD_DEFAULT);
            $stmt = $conn->prepare("UPDATE nguoi_dung SET ho_ten = ?, email = ?, so_dien_thoai = ?, mat_khau = ?, vai_tro_id = ?, trang_thai = ? WHERE id = ?");
            if (!$stmt) {
                respond_error($conn, 500, "DB error: " . $conn->error);
            }
            $stmt->bind_param("ssssiii", $ho_ten, $email, $so_dien_thoai, $hashed, $vai_tro_id, $trang_thai, $userId);
        } else {
            $stmt = $conn->prepare("UPDATE nguoi_dung SET ho_ten = ?, email = ?, so_dien_thoai = ?, vai_tro_id = ?, trang_thai = ? WHERE id = ?");
            if (!$stmt) {
                respond_error($conn, 500, "DB error: " . $conn->error);
            }
            $stmt->bind_param("sssiii", $ho_ten, $email, $so_dien_thoai, $vai_tro_id, $trang_thai, $userId);
        }

        if ($stmt->execute()) {
            echo json_encode(array("message" => "Cập nhật thành công."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Cập nhật thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'DELETE') {
        $stmt = $conn->prepare("DELETE FROM nguoi_dung WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("i", $userId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Đã xóa người dùng."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Xóa thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } else {
        http_response_code(405);
        echo json_encode(array("message" => "Method Not Allowed"));
        $conn->close();
        exit();
    }
}

// Handle /api/categories/{id}
if (preg_match('#^/api/categories/(\d+)$#', $requestUri, $matches)) {
    $catId = intval($matches[1]);
    if ($method === 'PUT') {
        $data = json_decode(file_get_contents("php://input"), true);
        $ten = $data['ten_danh_muc'] ?? '';
        $thu_tu = isset($data['thu_tu_hien_thi']) ? intval($data['thu_tu_hien_thi']) : 0;
        $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
        if (empty($ten)) {
            http_response_code(400);
            echo json_encode(array("message" => "Vui lòng nhập tên danh mục."));
            $conn->close();
            exit();
        }
        $stmt = $conn->prepare("UPDATE danh_muc_san_pham SET ten_danh_muc = ?, thu_tu_hien_thi = ?, trang_thai = ? WHERE id = ?");
        $stmt->bind_param("siii", $ten, $thu_tu, $trang_thai, $catId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Cập nhật danh mục thành công."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Cập nhật thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'DELETE') {
        $stmt = $conn->prepare("DELETE FROM danh_muc_san_pham WHERE id = ?");
        $stmt->bind_param("i", $catId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Đã xóa danh mục."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Xóa thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } else {
        http_response_code(405);
        echo json_encode(array("message" => "Method Not Allowed"));
        $conn->close();
        exit();
    }
}

// Handle /api/categories/{id}
if (preg_match('#^/api/categories/(\d+)$#', $requestUri, $matches)) {
    $catId = intval($matches[1]);
    if ($method === 'PUT') {
        $data = json_decode(file_get_contents("php://input"), true);
        $ten = $data['ten_danh_muc'] ?? '';
        $thu_tu = isset($data['thu_tu_hien_thi']) ? intval($data['thu_tu_hien_thi']) : 0;
        $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
        if (empty($ten)) {
            respond_error($conn, 400, "Vui lòng nhập tên danh mục.");
        }
        $stmt = $conn->prepare("UPDATE danh_muc_san_pham SET ten_danh_muc = ?, thu_tu_hien_thi = ?, trang_thai = ? WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("siii", $ten, $thu_tu, $trang_thai, $catId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Cập nhật danh mục thành công."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Cập nhật thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'DELETE') {
        $stmt = $conn->prepare("DELETE FROM danh_muc_san_pham WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("i", $catId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Đã xóa danh mục."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Xóa thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } else {
        http_response_code(405);
        echo json_encode(array("message" => "Method Not Allowed"));
        $conn->close();
        exit();
    }
}

// Handle /api/products/{id}
if (preg_match('#^/api/products/(\d+)$#', $requestUri, $matches)) {
    $prodId = intval($matches[1]);
    if ($method === 'GET') {
        // Get product details
        $sql = "SELECT p.id, p.ten_san_pham, p.ma_san_pham, p.danh_muc_id, p.thuong_hieu, p.chat_lieu, 
                       p.mo_ta_ngan, p.mo_ta_chi_tiet, p.gia_niem_yet, p.gia_khuyen_mai, 
                       p.so_luong_ton, p.trang_thai, c.ten_danh_muc
                FROM san_pham p 
                LEFT JOIN danh_muc_san_pham c ON p.danh_muc_id = c.id
                WHERE p.id = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("i", $prodId);
        $stmt->execute();
        $result = $stmt->get_result();
        if ($result->num_rows === 1) {
            $product = $result->fetch_assoc();
            
            // Get all images for this product
            $imgSql = "SELECT duong_dan, la_anh_chinh FROM hinh_anh_san_pham WHERE san_pham_id = ? ORDER BY la_anh_chinh DESC, id ASC";
            $imgStmt = $conn->prepare($imgSql);
            $imgStmt->bind_param("i", $prodId);
            $imgStmt->execute();
            $imgResult = $imgStmt->get_result();
            $images = [];
            $mainImage = null;
            while ($imgRow = $imgResult->fetch_assoc()) {
                if ($imgRow['la_anh_chinh'] == 1 && !$mainImage) {
                    $mainImage = $imgRow['duong_dan'];
                }
                $images[] = $imgRow['duong_dan'];
            }
            $imgStmt->close();
            
            // Add images to product data
            $product['hinh_anh'] = $mainImage ? $mainImage : (count($images) > 0 ? $images[0] : null);
            $product['hinh_anh_list'] = $images;
            
            echo json_encode($product);
        } else {
            http_response_code(404);
            echo json_encode(array("message" => "Product not found"));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'PUT') {
        $data = json_decode(file_get_contents("php://input"), true);
        $ten = $data['ten_san_pham'] ?? '';
        $ma = $data['ma_san_pham'] ?? '';
        $danh_muc_id = isset($data['danh_muc_id']) ? intval($data['danh_muc_id']) : 0;
        $gia_niem_yet = isset($data['gia_niem_yet']) ? floatval($data['gia_niem_yet']) : 0;
        $gia_khuyen_mai = isset($data['gia_khuyen_mai']) && $data['gia_khuyen_mai'] !== '' ? floatval($data['gia_khuyen_mai']) : null;
        $so_luong_ton = isset($data['so_luong_ton']) ? intval($data['so_luong_ton']) : 0;
        $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
        $hinh_anh = isset($data['hinh_anh']) ? trim($data['hinh_anh']) : null;

        if (empty($ten) || empty($ma) || $danh_muc_id <= 0) {
            respond_error($conn, 400, "Vui lòng nhập đủ tên, mã và danh mục.");
        }

        $stmt = $conn->prepare("SELECT id FROM san_pham WHERE ma_san_pham = ? AND id <> ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("si", $ma, $prodId);
        $stmt->execute();
        $stmt->store_result();
        if ($stmt->num_rows > 0) {
            $stmt->close();
            respond_error($conn, 409, "Mã sản phẩm đã tồn tại.");
        }
        $stmt->close();

        $stmt = $conn->prepare("UPDATE san_pham SET ten_san_pham = ?, ma_san_pham = ?, danh_muc_id = ?, gia_niem_yet = ?, gia_khuyen_mai = ?, so_luong_ton = ?, trang_thai = ? WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("ssiddiis", $ten, $ma, $danh_muc_id, $gia_niem_yet, $gia_khuyen_mai, $so_luong_ton, $trang_thai, $prodId);

        if ($stmt->execute()) {
            // update image if provided (non-empty)
            if ($hinh_anh !== null && $hinh_anh !== '') {
                // clear old main image
                $conn->query("DELETE FROM hinh_anh_san_pham WHERE san_pham_id = $prodId AND la_anh_chinh = 1");
                $imgStmt = $conn->prepare("INSERT INTO hinh_anh_san_pham (san_pham_id, duong_dan, la_anh_chinh) VALUES (?, ?, 1)");
                if ($imgStmt) {
                    $imgStmt->bind_param("is", $prodId, $hinh_anh);
                    $imgStmt->execute();
                    $imgStmt->close();
                }
            }
            echo json_encode(array("message" => "Cập nhật sản phẩm thành công."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Cập nhật thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } elseif ($method === 'DELETE') {
        // delete images first (FK has ON DELETE CASCADE but explicit for clarity)
        $conn->query("DELETE FROM hinh_anh_san_pham WHERE san_pham_id = $prodId");
        $stmt = $conn->prepare("DELETE FROM san_pham WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("i", $prodId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Đã xóa sản phẩm."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Xóa thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } else {
        http_response_code(405);
        echo json_encode(array("message" => "Method Not Allowed"));
        $conn->close();
        exit();
    }
}

// Handle /api/orders/{id} for status update
if (preg_match('#^/api/orders/(\d+)$#', $requestUri, $matches)) {
    $orderId = intval($matches[1]);
    if ($method === 'PUT') {
        $data = json_decode(file_get_contents("php://input"), true);
        $trang_thai_id = isset($data['trang_thai_id']) ? intval($data['trang_thai_id']) : 0;
        if ($trang_thai_id <= 0) {
            respond_error($conn, 400, "Trạng thái không hợp lệ.");
        }
        $stmt = $conn->prepare("UPDATE don_hang SET trang_thai_id = ? WHERE id = ?");
        if (!$stmt) {
            respond_error($conn, 500, "DB error: " . $conn->error);
        }
        $stmt->bind_param("ii", $trang_thai_id, $orderId);
        if ($stmt->execute()) {
            echo json_encode(array("message" => "Cập nhật trạng thái đơn hàng thành công."));
        } else {
            http_response_code(500);
            echo json_encode(array("message" => "Cập nhật thất bại: " . $stmt->error));
        }
        $stmt->close();
        $conn->close();
        exit();
    } else {
        http_response_code(405);
        echo json_encode(array("message" => "Method Not Allowed"));
        $conn->close();
        exit();
    }
}

// Simple routing
switch ($requestUri) {
    case '/api/categories':
        if ($method == 'GET') {
            $sql = "SELECT id, ten_danh_muc, thu_tu_hien_thi, trang_thai FROM danh_muc_san_pham ORDER BY thu_tu_hien_thi ASC";
            $result = $conn->query($sql);
            $categories = [];
            if ($result->num_rows > 0) {
                while($row = $result->fetch_assoc()) {
                    $categories[] = $row;
                }
            }
            echo json_encode($categories);
        } elseif ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);
            $ten = $data['ten_danh_muc'] ?? '';
            $thu_tu = isset($data['thu_tu_hien_thi']) ? intval($data['thu_tu_hien_thi']) : 0;
            $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
            if (empty($ten)) {
                http_response_code(400);
                echo json_encode(array("message" => "Vui lòng nhập tên danh mục."));
                break;
            }
            $stmt = $conn->prepare("INSERT INTO danh_muc_san_pham (ten_danh_muc, thu_tu_hien_thi, trang_thai) VALUES (?, ?, ?)");
            $stmt->bind_param("sii", $ten, $thu_tu, $trang_thai);
            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode(array("message" => "Tạo danh mục thành công.", "id" => $stmt->insert_id));
            } else {
                http_response_code(500);
                echo json_encode(array("message" => "Tạo danh mục thất bại: " . $stmt->error));
            }
            $stmt->close();
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/users':
        // Simple user listing (no auth enforcement; ensure to secure in production)
        if ($method == 'GET') {
            $sql = "SELECT id, ho_ten, email, so_dien_thoai, vai_tro_id, trang_thai, ngay_tao FROM nguoi_dung ORDER BY ngay_tao DESC";
            $result = $conn->query($sql);
            $users = [];
            if ($result && $result->num_rows > 0) {
                while ($row = $result->fetch_assoc()) {
                    $users[] = $row;
                }
            }
            echo json_encode($users);
        } elseif ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);
            $ho_ten = $data['ho_ten'] ?? '';
            $email = $data['email'] ?? '';
            $so_dien_thoai = $data['so_dien_thoai'] ?? '';
            $mat_khau = $data['mat_khau'] ?? '';
            $vai_tro_id = isset($data['vai_tro_id']) ? intval($data['vai_tro_id']) : 1;
            $trang_thai = isset($data['trang_thai']) ?   intval($data['trang_thai']) : 1;

            if (empty($ho_ten) || empty($email) || empty($so_dien_thoai) || empty($mat_khau)) {
                http_response_code(400);
                echo json_encode(array("message" => "Vui lòng điền đầy đủ thông tin."));
                break;
            }

            $stmt = $conn->prepare("SELECT id FROM nguoi_dung WHERE email = ? OR so_dien_thoai = ?");
            $stmt->bind_param("ss", $email, $so_dien_thoai);
            $stmt->execute();
            $stmt->store_result();
            if ($stmt->num_rows > 0) {
                http_response_code(409);
                echo json_encode(array("message" => "Email hoặc số điện thoại đã tồn tại."));
                $stmt->close();
                break;
            }
            $stmt->close();

            $hashed = password_hash($mat_khau, PASSWORD_DEFAULT);
            $stmt = $conn->prepare("INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau, vai_tro_id, trang_thai) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->bind_param("ssssii", $ho_ten, $email, $so_dien_thoai, $hashed, $vai_tro_id, $trang_thai);
            if ($stmt->execute()) {
                http_response_code(201);
                echo json_encode(array("message" => "Tạo người dùng thành công.", "id" => $stmt->insert_id));
            } else {
                http_response_code(500);
                echo json_encode(array("message" => "Tạo thất bại: " . $stmt->error));
            }
            $stmt->close();
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/products':
        if ($method == 'GET') {
            $sql = "SELECT p.id, p.ten_san_pham, p.ma_san_pham, p.danh_muc_id, p.thuong_hieu, p.chat_lieu,
                           p.mo_ta_ngan, p.mo_ta_chi_tiet, p.gia_niem_yet, p.gia_khuyen_mai, 
                           p.so_luong_ton, p.trang_thai, c.ten_danh_muc, img.duong_dan AS hinh_anh
                    FROM san_pham p 
                    LEFT JOIN danh_muc_san_pham c ON p.danh_muc_id = c.id
                    LEFT JOIN (
                        SELECT san_pham_id, duong_dan
                        FROM hinh_anh_san_pham
                        WHERE la_anh_chinh = 1
                    ) img ON img.san_pham_id = p.id
                    WHERE p.trang_thai = 1
                    ORDER BY p.ngay_tao DESC";
            $result = $conn->query($sql);
            $products = [];
            if ($result->num_rows > 0) {
                while($row = $result->fetch_assoc()) {
                    $products[] = $row;
                }
            }
            echo json_encode($products);
        } elseif ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);
            $ten = $data['ten_san_pham'] ?? '';
            $ma = $data['ma_san_pham'] ?? '';
            $danh_muc_id = isset($data['danh_muc_id']) ? intval($data['danh_muc_id']) : 0;
            $gia_niem_yet = isset($data['gia_niem_yet']) ? floatval($data['gia_niem_yet']) : 0;
            $gia_khuyen_mai = isset($data['gia_khuyen_mai']) && $data['gia_khuyen_mai'] !== '' ? floatval($data['gia_khuyen_mai']) : null;
            $so_luong_ton = isset($data['so_luong_ton']) ? intval($data['so_luong_ton']) : 0;
            $trang_thai = isset($data['trang_thai']) ? intval($data['trang_thai']) : 1;
            $hinh_anh = isset($data['hinh_anh']) ? trim($data['hinh_anh']) : null;

            if (empty($ten) || empty($ma) || $danh_muc_id <= 0) {
                respond_error($conn, 400, "Vui lòng nhập đủ tên, mã và danh mục.");
            }

            $stmt = $conn->prepare("SELECT id FROM san_pham WHERE ma_san_pham = ?");
            if (!$stmt) {
                respond_error($conn, 500, "DB error: " . $conn->error);
            }
            $stmt->bind_param("s", $ma);
            $stmt->execute();
            $stmt->store_result();
            if ($stmt->num_rows > 0) {
                $stmt->close();
                respond_error($conn, 409, "Mã sản phẩm đã tồn tại.");
            }
            $stmt->close();

            $stmt = $conn->prepare("INSERT INTO san_pham (ten_san_pham, ma_san_pham, danh_muc_id, gia_niem_yet, gia_khuyen_mai, so_luong_ton, trang_thai) VALUES (?, ?, ?, ?, ?, ?, ?)");
            if (!$stmt) {
                respond_error($conn, 500, "DB error: " . $conn->error);
            }
            $stmt->bind_param("ssiddii", $ten, $ma, $danh_muc_id, $gia_niem_yet, $gia_khuyen_mai, $so_luong_ton, $trang_thai);
            if ($stmt->execute()) {
                $newId = $stmt->insert_id;
                if ($hinh_anh !== null && $hinh_anh !== '') {
                    $imgStmt = $conn->prepare("INSERT INTO hinh_anh_san_pham (san_pham_id, duong_dan, la_anh_chinh) VALUES (?, ?, 1)");
                    if ($imgStmt) {
                        $imgStmt->bind_param("is", $newId, $hinh_anh);
                        $imgStmt->execute();
                        $imgStmt->close();
                    }
                }
                http_response_code(201);
                echo json_encode(array("message" => "Tạo sản phẩm thành công.", "id" => $newId));
            } else {
                http_response_code(500);
                echo json_encode(array("message" => "Tạo sản phẩm thất bại: " . $stmt->error));
            }
            $stmt->close();
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/orders':
        if ($method == 'GET') {
            $sql = "SELECT dh.id, dh.ma_don_hang, dh.ho_ten_nguoi_nhan, dh.so_dien_thoai_nguoi_nhan,
                           dh.tong_tien_thanh_toan, dh.ngay_dat,
                           dh.trang_thai_id, dh.phuong_thuc_id,
                           t.ten_trang_thai AS trang_thai,
                           p.ten_hien_thi   AS phuong_thuc
                    FROM don_hang dh
                    LEFT JOIN trang_thai_don_hang t ON dh.trang_thai_id = t.id
                    LEFT JOIN phuong_thuc_thanh_toan p ON dh.phuong_thuc_id = p.id
                    ORDER BY dh.ngay_dat DESC";
            $result = $conn->query($sql);
            $orders = [];
            if ($result && $result->num_rows > 0) {
                while ($row = $result->fetch_assoc()) {
                    $orders[] = $row;
                }
            }
            echo json_encode($orders);
        } elseif ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);
            $nguoi_dung_id = isset($data['nguoi_dung_id']) ? intval($data['nguoi_dung_id']) : 0;
            $ho_ten_nguoi_nhan = trim($data['ho_ten_nguoi_nhan'] ?? '');
            $so_dien_thoai_nguoi_nhan = trim($data['so_dien_thoai_nguoi_nhan'] ?? '');
            $dia_chi_giao_hang = trim($data['dia_chi_giao_hang'] ?? '');
            $ghi_chu = trim($data['ghi_chu'] ?? '');
            $phuong_thuc_id = isset($data['phuong_thuc_id']) ? intval($data['phuong_thuc_id']) : 1;
            $items = $data['items'] ?? [];

            if ($nguoi_dung_id <= 0 || empty($ho_ten_nguoi_nhan) || empty($so_dien_thoai_nguoi_nhan) || empty($dia_chi_giao_hang)) {
                respond_error($conn, 400, "Vui lòng nhập đầy đủ thông tin người nhận và đăng nhập trước khi đặt hàng.");
            }
            if (!is_array($items) || count($items) === 0) {
                respond_error($conn, 400, "Giỏ hàng trống.");
            }

            $conn->begin_transaction();
            try {
                $tong_tien_hang = 0;
                $phi_van_chuyen = 0;
                $orderItems = [];

                $stmtProd = $conn->prepare("SELECT id, ten_san_pham, gia_niem_yet, gia_khuyen_mai, so_luong_ton FROM san_pham WHERE id = ? AND trang_thai = 1 FOR UPDATE");
                if (!$stmtProd) {
                    throw new Exception("DB error: " . $conn->error);
                }

                foreach ($items as $it) {
                    $pid = isset($it['san_pham_id']) ? intval($it['san_pham_id']) : 0;
                    $qty = isset($it['so_luong']) ? intval($it['so_luong']) : 0;
                    if ($pid <= 0 || $qty <= 0) {
                        throw new Exception("Sản phẩm hoặc số lượng không hợp lệ.");
                    }
                    $stmtProd->bind_param("i", $pid);
                    $stmtProd->execute();
                    $res = $stmtProd->get_result();
                    if ($res->num_rows !== 1) {
                        throw new Exception("Sản phẩm không tồn tại hoặc đã ngừng bán.");
                    }
                    $p = $res->fetch_assoc();
                    if ($p['so_luong_ton'] < $qty) {
                        throw new Exception("Sản phẩm '{$p['ten_san_pham']}' không đủ tồn kho.");
                    }
                    $gia = ($p['gia_khuyen_mai'] !== null && $p['gia_khuyen_mai'] > 0) ? floatval($p['gia_khuyen_mai']) : floatval($p['gia_niem_yet']);
                    $thanh_tien = $gia * $qty;
                    $tong_tien_hang += $thanh_tien;
                    $orderItems[] = array(
                        "san_pham_id" => $p['id'],
                        "so_luong" => $qty,
                        "don_gia" => $gia,
                        "thanh_tien" => $thanh_tien
                    );
                }
                $stmtProd->close();

                $tong_tien_thanh_toan = $tong_tien_hang + $phi_van_chuyen;
                $trang_thai_id = 1; // 'Cho xac nhan'
                $ma_don_hang = 'DH' . date('YmdHis') . rand(100, 999);

                $stmtOrder = $conn->prepare("INSERT INTO don_hang (ma_don_hang, nguoi_dung_id, ho_ten_nguoi_nhan, so_dien_thoai_nguoi_nhan, dia_chi_giao_hang, ghi_chu, tong_tien_hang, phi_van_chuyen, tong_tien_thanh_toan, phuong_thuc_id, trang_thai_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                if (!$stmtOrder) {
                    throw new Exception("DB error: " . $conn->error);
                }
                $stmtOrder->bind_param(
                    "sissssdddii",
                    $ma_don_hang,
                    $nguoi_dung_id,
                    $ho_ten_nguoi_nhan,
                    $so_dien_thoai_nguoi_nhan,
                    $dia_chi_giao_hang,
                    $ghi_chu,
                    $tong_tien_hang,
                    $phi_van_chuyen,
                    $tong_tien_thanh_toan,
                    $phuong_thuc_id,
                    $trang_thai_id
                );
                if (!$stmtOrder->execute()) {
                    throw new Exception("Không thể tạo đơn hàng: " . $stmtOrder->error);
                }
                $orderId = $stmtOrder->insert_id;
                $stmtOrder->close();

                $stmtDetail = $conn->prepare("INSERT INTO don_hang_chi_tiet (don_hang_id, san_pham_id, so_luong, don_gia, thanh_tien) VALUES (?, ?, ?, ?, ?)");
                if (!$stmtDetail) {
                    throw new Exception("DB error: " . $conn->error);
                }
                $stmtUpdateStock = $conn->prepare("UPDATE san_pham SET so_luong_ton = so_luong_ton - ? WHERE id = ?");
                if (!$stmtUpdateStock) {
                    throw new Exception("DB error: " . $conn->error);
                }

                foreach ($orderItems as $oi) {
                    $pid = $oi['san_pham_id'];
                    $qty = $oi['so_luong'];
                    $gia = $oi['don_gia'];
                    $tt = $oi['thanh_tien'];

                    $stmtDetail->bind_param("iiidd", $orderId, $pid, $qty, $gia, $tt);
                    if (!$stmtDetail->execute()) {
                        throw new Exception("Không thể lưu chi tiết đơn hàng: " . $stmtDetail->error);
                    }
                    $stmtUpdateStock->bind_param("ii", $qty, $pid);
                    if (!$stmtUpdateStock->execute()) {
                        throw new Exception("Không thể cập nhật tồn kho: " . $stmtUpdateStock->error);
                    }
                }
                $stmtDetail->close();
                $stmtUpdateStock->close();

                $conn->commit();
                http_response_code(201);
                echo json_encode(array(
                    "message" => "Đặt hàng thành công.",
                    "ma_don_hang" => $ma_don_hang,
                    "order_id" => $orderId,
                    "tong_tien_thanh_toan" => $tong_tien_thanh_toan
                ));
            } catch (Exception $e) {
                $conn->rollback();
                respond_error($conn, 400, $e->getMessage());
            }
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/my-orders':
        if ($method == 'GET') {
            $userId = isset($_GET['user_id']) ? intval($_GET['user_id']) : 0;
            if ($userId <= 0) {
                respond_error($conn, 400, "Thiếu hoặc sai user_id.");
            }
            $sql = "SELECT dh.id, dh.ma_don_hang, dh.ho_ten_nguoi_nhan, dh.so_dien_thoai_nguoi_nhan,
                           dh.tong_tien_thanh_toan, dh.ngay_dat,
                           dh.trang_thai_id, dh.phuong_thuc_id,
                           t.ten_trang_thai AS trang_thai,
                           p.ten_hien_thi   AS phuong_thuc
                    FROM don_hang dh
                    LEFT JOIN trang_thai_don_hang t ON dh.trang_thai_id = t.id
                    LEFT JOIN phuong_thuc_thanh_toan p ON dh.phuong_thuc_id = p.id
                    WHERE dh.nguoi_dung_id = ?
                    ORDER BY dh.ngay_dat DESC";
            $stmt = $conn->prepare($sql);
            if (!$stmt) {
                respond_error($conn, 500, "DB error: " . $conn->error);
            }
            $stmt->bind_param("i", $userId);
            $stmt->execute();
            $result = $stmt->get_result();
            $orders = [];
            while ($row = $result->fetch_assoc()) {
                $orders[] = $row;
            }
            $stmt->close();

            // Load items for each order
            if (count($orders) > 0) {
                $stmtItems = $conn->prepare("SELECT ct.san_pham_id, sp.ten_san_pham, ct.so_luong, ct.don_gia, ct.thanh_tien FROM don_hang_chi_tiet ct LEFT JOIN san_pham sp ON sp.id = ct.san_pham_id WHERE ct.don_hang_id = ?");
                if ($stmtItems) {
                    foreach ($orders as &$od) {
                        $stmtItems->bind_param("i", $od['id']);
                        $stmtItems->execute();
                        $resIt = $stmtItems->get_result();
                        $items = [];
                        while ($it = $resIt->fetch_assoc()) {
                            $items[] = $it;
                        }
                        $od['items'] = $items;
                    }
                    $stmtItems->close();
                }
            }
            echo json_encode($orders);
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/register':
        if ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);

            $ho_ten = $data['ho_ten'] ?? '';
            $email = $data['email'] ?? '';
            $so_dien_thoai = $data['so_dien_thoai'] ?? '';
            $mat_khau = $data['mat_khau'] ?? '';
            $vai_tro_id = 1; // Default to USER

            if (empty($ho_ten) || empty($email) || empty($so_dien_thoai) || empty($mat_khau)) {
                http_response_code(400);
                echo json_encode(array("message" => "Vui lòng điền đầy đủ thông tin."));
                break;
            }

            // Check if email or phone already exists
            $stmt = $conn->prepare("SELECT id FROM nguoi_dung WHERE email = ? OR so_dien_thoai = ?");
            $stmt->bind_param("ss", $email, $so_dien_thoai);
            $stmt->execute();
            $stmt->store_result();

            if ($stmt->num_rows > 0) {
                http_response_code(409); // Conflict
                echo json_encode(array("message" => "Email hoặc số điện thoại đã tồn tại."));
                $stmt->close();
                break;
            }
            $stmt->close();

            $hashed_password = password_hash($mat_khau, PASSWORD_DEFAULT);

            $stmt = $conn->prepare("INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau, vai_tro_id) VALUES (?, ?, ?, ?, ?)");
            $stmt->bind_param("ssssi", $ho_ten, $email, $so_dien_thoai, $hashed_password, $vai_tro_id);

            if ($stmt->execute()) {
                http_response_code(201); // Created
                echo json_encode(array("message" => "Đăng ký thành công."));
            } else {
                http_response_code(500);
                echo json_encode(array("message" => "Đăng ký thất bại: " . $stmt->error));
            }
            $stmt->close();
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    case '/api/login':
        if ($method == 'POST') {
            $data = json_decode(file_get_contents("php://input"), true);

            $email = $data['email'] ?? '';
            $mat_khau = $data['mat_khau'] ?? '';

            if (empty($email) || empty($mat_khau)) {
                http_response_code(400);
                echo json_encode(array("message" => "Vui lòng điền đầy đủ email và mật khẩu."));
                break;
            }

            $stmt = $conn->prepare("SELECT id, ho_ten, email, mat_khau, vai_tro_id FROM nguoi_dung WHERE email = ? AND trang_thai = 1");
            $stmt->bind_param("s", $email);
            $stmt->execute();
            $result = $stmt->get_result();

            if ($result->num_rows == 1) {
                $user = $result->fetch_assoc();
                if (password_verify($mat_khau, $user['mat_khau'])) {
                    http_response_code(200);
                    unset($user['mat_khau']); // Remove password hash before sending to frontend
                    echo json_encode(array("message" => "Đăng nhập thành công.", "user" => $user));
                } else {
                    http_response_code(401); // Unauthorized
                    echo json_encode(array("message" => "Mật khẩu không chính xác."));
                }
            } else {
                http_response_code(401); // Unauthorized
                echo json_encode(array("message" => "Email không tồn tại hoặc tài khoản bị khóa."));
            }
            $stmt->close();
        } else {
            http_response_code(405);
            echo json_encode(array("message" => "Method Not Allowed"));
        }
        break;

    default:
        http_response_code(404);
        echo json_encode(array("message" => "Not Found"));
        break;
}

$conn->close();
?>
