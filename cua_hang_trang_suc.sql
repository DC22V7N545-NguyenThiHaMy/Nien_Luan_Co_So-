-- TẠO DATABASE
CREATE DATABASE IF NOT EXISTS cua_hang_trang_suc
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE cua_hang_trang_suc;

----------------------------------------------------------
-- 1. BẢNG VAI TRÒ (User, Admin)
----------------------------------------------------------
CREATE TABLE vai_tro (
    id           TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_vai_tro  VARCHAR(50) NOT NULL UNIQUE  -- 'USER', 'ADMIN'
) ENGINE=InnoDB;

INSERT INTO vai_tro (ten_vai_tro) VALUES ('USER'), ('ADMIN');

----------------------------------------------------------
-- 2. BẢNG NGƯỜI DÙNG (khách + admin)
----------------------------------------------------------
CREATE TABLE nguoi_dung (
    id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ho_ten           VARCHAR(100) NOT NULL,
    email            VARCHAR(100) NOT NULL UNIQUE,
    so_dien_thoai    VARCHAR(20)  NOT NULL UNIQUE,
    mat_khau         VARCHAR(255) NOT NULL,  -- lưu password hash
    dia_chi_mac_dinh VARCHAR(255),
    vai_tro_id       TINYINT UNSIGNED NOT NULL,
    trang_thai       TINYINT(1) NOT NULL DEFAULT 1, -- 1: hoat dong, 0: bi khoa
    ngay_tao         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                      ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_nguoi_dung_vai_tro
        FOREIGN KEY (vai_tro_id) REFERENCES vai_tro(id)
) ENGINE=InnoDB;

----------------------------------------------------------
-- 3. BẢNG DANH MỤC SẢN PHẨM (day chuyen, nhan, vong tay,...)
----------------------------------------------------------
CREATE TABLE danh_muc_san_pham (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_danh_muc   VARCHAR(100) NOT NULL,
    mo_ta          TEXT,
    thu_tu_hien_thi INT UNSIGNED DEFAULT 0,
    trang_thai     TINYINT(1) NOT NULL DEFAULT 1, -- 1: hien thi, 0: an
    ngay_tao       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                   ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

----------------------------------------------------------
-- 4. BẢNG SẢN PHẨM
----------------------------------------------------------
CREATE TABLE san_pham (
    id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_san_pham      VARCHAR(200) NOT NULL,
    ma_san_pham       VARCHAR(50)  NOT NULL UNIQUE,
    danh_muc_id       INT UNSIGNED NOT NULL,
    thuong_hieu       VARCHAR(100),
    chat_lieu         VARCHAR(100),       -- vang, bac, kim cuong,...
    mo_ta_ngan        VARCHAR(255),
    mo_ta_chi_tiet    TEXT,
    gia_niem_yet      DECIMAL(15,2) NOT NULL,
    gia_khuyen_mai    DECIMAL(15,2),      -- co the NULL neu khong giam gia
    so_luong_ton      INT UNSIGNED NOT NULL DEFAULT 0,
    trang_thai        TINYINT(1) NOT NULL DEFAULT 1, -- 1: dang ban, 0: ngung ban
    ngay_tao          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                         ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_san_pham_danh_muc
        FOREIGN KEY (danh_muc_id) REFERENCES danh_muc_san_pham(id)
) ENGINE=InnoDB;

----------------------------------------------------------
-- 5. BẢNG HÌNH ẢNH SẢN PHẨM
----------------------------------------------------------
CREATE TABLE hinh_anh_san_pham (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    san_pham_id   BIGINT UNSIGNED NOT NULL,
    duong_dan     VARCHAR(255) NOT NULL,   -- link file anh
    la_anh_chinh  TINYINT(1) NOT NULL DEFAULT 0,
    CONSTRAINT fk_hinh_anh_san_pham
        FOREIGN KEY (san_pham_id) REFERENCES san_pham(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

----------------------------------------------------------
-- 6. BẢNG PHƯƠNG THỨC THANH TOÁN (COD, chuyển khoản,...)
----------------------------------------------------------
CREATE TABLE phuong_thuc_thanh_toan (
    id           TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_hien_thi VARCHAR(100) NOT NULL, -- 'COD', 'Chuyen khoan',...
    mo_ta        TEXT
) ENGINE=InnoDB;

----------------------------------------------------------
-- 7. BẢNG TRẠNG THÁI ĐƠN HÀNG
--   (cho theo doi don hang: cho xu ly, dang giao, hoan tat,...)
----------------------------------------------------------
CREATE TABLE trang_thai_don_hang (
    id           TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_trang_thai VARCHAR(50) NOT NULL,  -- 'Cho xac nhan', 'Dang giao',...
    mo_ta        TEXT
) ENGINE=InnoDB;

-- Co the insert san cac trang thai co ban
INSERT INTO trang_thai_don_hang (ten_trang_thai) VALUES
('Cho xac nhan'),
('Dang xu ly'),
('Dang giao'),
('Hoan tat'),
('Da huy');

----------------------------------------------------------
-- 8. BẢNG GIỎ HÀNG
--   (moi user co 1 gio_hang dang hoat dong)
----------------------------------------------------------
CREATE TABLE gio_hang (
    id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nguoi_dung_id  BIGINT UNSIGNED NOT NULL,
    trang_thai     TINYINT(1) NOT NULL DEFAULT 1, -- 1: dang su dung, 0: da chuyen thanh don hang
    ngay_tao       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                      ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_gio_hang_nguoi_dung
        FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

----------------------------------------------------------
-- 9. BẢNG CHI TIẾT GIỎ HÀNG
----------------------------------------------------------
CREATE TABLE gio_hang_chi_tiet (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    gio_hang_id   BIGINT UNSIGNED NOT NULL,
    san_pham_id   BIGINT UNSIGNED NOT NULL,
    so_luong      INT UNSIGNED NOT NULL,
    don_gia       DECIMAL(15,2) NOT NULL,  -- don gia tai thoi diem them vao gio
    thanh_tien    DECIMAL(15,2) NOT NULL,
    CONSTRAINT fk_ghct_gio_hang
        FOREIGN KEY (gio_hang_id) REFERENCES gio_hang(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_ghct_san_pham
        FOREIGN KEY (san_pham_id) REFERENCES san_pham(id)
) ENGINE=InnoDB;

----------------------------------------------------------
-- 10. BẢNG ĐƠN HÀNG
----------------------------------------------------------
CREATE TABLE don_hang (
    id                     BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_don_hang            VARCHAR(30) NOT NULL UNIQUE,
    nguoi_dung_id          BIGINT UNSIGNED NOT NULL,  -- nguoi dat
    ho_ten_nguoi_nhan      VARCHAR(100) NOT NULL,
    so_dien_thoai_nguoi_nhan VARCHAR(20) NOT NULL,
    dia_chi_giao_hang      VARCHAR(255) NOT NULL,
    ghi_chu                VARCHAR(255),
    tong_tien_hang         DECIMAL(15,2) NOT NULL,
    phi_van_chuyen         DECIMAL(15,2) NOT NULL DEFAULT 0,
    tong_tien_thanh_toan   DECIMAL(15,2) NOT NULL,
    phuong_thuc_id         TINYINT UNSIGNED NOT NULL,
    trang_thai_id          TINYINT UNSIGNED NOT NULL,
    ngay_dat               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
                                           ON UPDATE CURRENT_TIMESTAMP,
    ngay_giao_du_kien      DATETIME,
    ngay_hoan_thanh        DATETIME,
    CONSTRAINT fk_don_hang_nguoi_dung
        FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id),
    CONSTRAINT fk_don_hang_pttt
        FOREIGN KEY (phuong_thuc_id) REFERENCES phuong_thuc_thanh_toan(id),
    CONSTRAINT fk_don_hang_trang_thai
        FOREIGN KEY (trang_thai_id) REFERENCES trang_thai_don_hang(id)
) ENGINE=InnoDB;

----------------------------------------------------------
-- 11. BẢNG CHI TIẾT ĐƠN HÀNG
----------------------------------------------------------
CREATE TABLE don_hang_chi_tiet (
    id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    don_hang_id   BIGINT UNSIGNED NOT NULL,
    san_pham_id   BIGINT UNSIGNED NOT NULL,
    so_luong      INT UNSIGNED NOT NULL,
    don_gia       DECIMAL(15,2) NOT NULL,  -- don gia tai thoi diem dat
    thanh_tien    DECIMAL(15,2) NOT NULL,
    CONSTRAINT fk_dhct_don_hang
        FOREIGN KEY (don_hang_id) REFERENCES don_hang(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_dhct_san_pham
        FOREIGN KEY (san_pham_id) REFERENCES san_pham(id)
) ENGINE=InnoDB;
