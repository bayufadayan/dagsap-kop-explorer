-- phpMyAdmin SQL Dump
-- version 5.2.0
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Dec 03, 2026 at 04:05 AM
-- Server version: 8.0.30
-- PHP Version: 8.3.8

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `kop_try`
--

-- --------------------------------------------------------

--
-- Table structure for table `access_audit_logs`
--

CREATE TABLE `access_audit_logs` (
  `id` char(36) NOT NULL,
  `event_type` varchar(60) NOT NULL,
  `share_link_id` char(36) DEFAULT NULL,
  `target_user_id` char(36) DEFAULT NULL,
  `performed_by_user_id` char(36) DEFAULT NULL,
  `access_session_id` char(36) DEFAULT NULL,
  `actor_label_snapshot` varchar(180) NOT NULL,
  `before_data` json DEFAULT NULL,
  `after_data` json DEFAULT NULL,
  `reason` text,
  `request_id` varchar(100) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `access_audit_logs`
--

INSERT INTO `access_audit_logs` (`id`, `event_type`, `share_link_id`, `target_user_id`, `performed_by_user_id`, `access_session_id`, `actor_label_snapshot`, `before_data`, `after_data`, `reason`, `request_id`, `created_at`) VALUES
('ee33f8cc-c116-4a11-ae67-e16ace45849e', 'user.permissions_updated', NULL, '154e3836-a738-4757-934a-a0def7e4e7bf', NULL, NULL, 'system/seeder', '[]', '[\"transactions.delete\", \"masters.reset.pic-mappings\", \"masters.reset.departments\", \"transactions.reset.origin\", \"imports.create\", \"transactions.reset.all\", \"imports.history.view\", \"explorer.view\", \"users.permissions.manage\", \"masters.reset.kop-origins\", \"views.manage\", \"masters.manage\", \"transactions.edit\", \"explorer.sandbox\", \"masters.reset.depo-cabang\", \"transactions.create\", \"imports.rollback\", \"shares.manage\", \"transactions.overwrite\", \"transactions.restore\", \"explorer.export\", \"audit.view\", \"masters.reset.accounts\", \"transactions.reset.period\", \"imports.validation.override\"]', 'Seed akun pengelola pertama', NULL, '2026-12-03 04:04:13.340');

-- --------------------------------------------------------

--
-- Table structure for table `access_sessions`
--

CREATE TABLE `access_sessions` (
  `id` char(36) NOT NULL,
  `access_type` enum('user','share') NOT NULL,
  `user_id` char(36) DEFAULT NULL,
  `share_link_id` char(36) DEFAULT NULL,
  `session_token_hash` varchar(64) NOT NULL,
  `refresh_token_hash` varchar(64) DEFAULT NULL,
  `expires_at` datetime(3) NOT NULL,
  `refresh_expires_at` datetime(3) DEFAULT NULL,
  `last_seen_at` datetime(3) DEFAULT NULL,
  `revoked_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `accounts`
--

CREATE TABLE `accounts` (
  `id` char(36) NOT NULL,
  `code` varchar(40) NOT NULL,
  `name` varchar(180) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `type` varchar(100) DEFAULT NULL,
  `dr_cr` varchar(20) DEFAULT NULL,
  `notes` text
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `department_masters`
--

CREATE TABLE `department_masters` (
  `id` char(36) NOT NULL,
  `name` varchar(150) NOT NULL,
  `normalized_name` varchar(150) NOT NULL,
  `aliases` json DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `fina_department_code` varchar(150) DEFAULT NULL,
  `fina_parent_department_code` varchar(150) DEFAULT NULL,
  `parent_department_name` varchar(150) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `divisions`
--

CREATE TABLE `divisions` (
  `id` char(36) NOT NULL,
  `name` varchar(150) NOT NULL,
  `normalized_name` varchar(150) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `import_batches`
--

CREATE TABLE `import_batches` (
  `id` char(36) NOT NULL,
  `report_id` char(36) DEFAULT NULL,
  `filename` varchar(255) NOT NULL,
  `file_sha256` varchar(64) NOT NULL,
  `file_size_bytes` bigint UNSIGNED NOT NULL,
  `sheet_name` varchar(255) DEFAULT NULL,
  `header_row` int UNSIGNED DEFAULT NULL,
  `column_mapping` json DEFAULT NULL,
  `status` enum('processing','review','committed','failed','cancelled','partially_rolled_back','rolled_back') NOT NULL,
  `validation_summary` json DEFAULT NULL,
  `review_version` int UNSIGNED NOT NULL DEFAULT '1',
  `review_config` json DEFAULT NULL,
  `reviewed_at` datetime(3) DEFAULT NULL,
  `rollback_revision` int UNSIGNED NOT NULL DEFAULT '0',
  `reconciliation_status` enum('matched','mismatch','unverifiable','not_available') NOT NULL DEFAULT 'not_available',
  `total_rows` int UNSIGNED NOT NULL DEFAULT '0',
  `inserted_count` int UNSIGNED NOT NULL DEFAULT '0',
  `updated_count` int UNSIGNED NOT NULL DEFAULT '0',
  `skipped_count` int UNSIGNED NOT NULL DEFAULT '0',
  `rejected_count` int UNSIGNED NOT NULL DEFAULT '0',
  `color` varchar(7) NOT NULL,
  `initiated_by_user_id` char(36) DEFAULT NULL,
  `initiated_by_share_link_id` char(36) DEFAULT NULL,
  `access_session_id` char(36) NOT NULL,
  `actor_label_snapshot` varchar(180) NOT NULL,
  `rollback_summary` json DEFAULT NULL,
  `rollback_session_id` char(36) DEFAULT NULL,
  `committed_at` datetime(3) DEFAULT NULL,
  `rolled_back_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `asal_kop` varchar(150) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `import_rows`
--

CREATE TABLE `import_rows` (
  `id` char(36) NOT NULL,
  `import_batch_id` char(36) NOT NULL,
  `row_number` int UNSIGNED NOT NULL,
  `row_type` enum('transaction','opening_balance','invalid') NOT NULL,
  `raw_data` json NOT NULL,
  `normalized_data` json DEFAULT NULL,
  `exact_fingerprint` varchar(64) DEFAULT NULL,
  `revision_fingerprint` varchar(64) DEFAULT NULL,
  `match_status` enum('new','exact_duplicate','historical_match','period_candidate','amount_candidate','ambiguous','invalid') NOT NULL,
  `match_details` json DEFAULT NULL,
  `matched_transaction_id` char(36) DEFAULT NULL,
  `transaction_id` char(36) DEFAULT NULL,
  `decision` enum('pending','insert','insert_as_new','skip','keep_database','overwrite','reject') NOT NULL DEFAULT 'pending',
  `decided_by_session_id` char(36) DEFAULT NULL,
  `decided_at` datetime(3) DEFAULT NULL,
  `validation_issues` json DEFAULT NULL,
  `rollback_state` enum('not_applicable','pending','reverted','blocked') NOT NULL DEFAULT 'not_applicable',
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `kop_origin_masters`
--

CREATE TABLE `kop_origin_masters` (
  `id` char(36) COLLATE utf8mb4_bin NOT NULL,
  `name` varchar(150) COLLATE utf8mb4_bin NOT NULL,
  `normalized_name` varchar(150) COLLATE utf8mb4_bin NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- --------------------------------------------------------

--
-- Table structure for table `master_revisions`
--

CREATE TABLE `master_revisions` (
  `id` char(36) NOT NULL,
  `entity_type` enum('account','department','pic_mapping','depo_cabang','kop_origin') NOT NULL,
  `entity_id` char(36) NOT NULL,
  `version` int UNSIGNED NOT NULL,
  `action` enum('create','update','deactivate','restore','rollback') NOT NULL,
  `source` enum('web','import','rollback') NOT NULL,
  `before_data` json DEFAULT NULL,
  `after_data` json NOT NULL,
  `import_batch_id` char(36) DEFAULT NULL,
  `import_row_id` char(36) DEFAULT NULL,
  `access_session_id` char(36) NOT NULL,
  `actor_label_snapshot` varchar(180) NOT NULL,
  `compensates_revision_id` char(36) DEFAULT NULL,
  `reason` text,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `permissions`
--

CREATE TABLE `permissions` (
  `id` char(36) NOT NULL,
  `code` varchar(100) NOT NULL,
  `name` varchar(120) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `can_assign_to_share` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `permissions`
--

INSERT INTO `permissions` (`id`, `code`, `name`, `description`, `can_assign_to_share`, `created_at`) VALUES
('0182d319-8392-49ee-b041-0b24e50ae381', 'transactions.delete', 'Hapus Transaksi', NULL, 1, '2026-12-03 04:04:05.792'),
('0956e22b-93f7-4753-ab3b-908415346cf0', 'masters.reset.pic-mappings', 'Reset PIC Mapping', NULL, 0, '2026-12-03 04:04:05.814'),
('137491c0-0b69-44f0-93a0-439bacf11daf', 'masters.reset.departments', 'Reset Divisi', NULL, 0, '2026-12-03 04:04:05.811'),
('223cf10e-f37e-4edf-bb15-5a2136143ae0', 'transactions.reset.origin', 'Reset Transaksi per Asal KOP', NULL, 0, '2026-12-03 04:04:05.799'),
('2ac073c3-69a7-4497-8eb8-fd3d8aac9aea', 'imports.create', 'Import Excel', NULL, 1, '2026-12-03 04:04:05.764'),
('32a9e8c3-062d-431b-be4d-926166c882e2', 'transactions.reset.all', 'Reset Seluruh Transaksi', NULL, 0, '2026-12-03 04:04:05.801'),
('358ce4d1-422a-44ba-a4bd-a01f886d6457', 'imports.history.view', 'Lihat Riwayat Import', NULL, 1, '2026-12-03 04:04:05.768'),
('3957a5b9-dc1a-4af9-a254-ea42a2d59d23', 'explorer.view', 'Lihat Explorer', NULL, 1, '2026-12-03 04:04:05.720'),
('3b3e832c-8f92-45bf-8b79-c12ea72e59ed', 'users.permissions.manage', 'Kelola Permission Akun', NULL, 0, '2026-12-03 04:04:05.831'),
('54b3fa05-f3a8-4e7b-b994-23adcc800db1', 'masters.reset.kop-origins', 'Reset Asal KOP', NULL, 0, '2026-12-03 04:04:05.820'),
('57d83b47-51fd-4498-841c-4a6281d08d26', 'views.manage', 'Kelola Saved View', NULL, 0, '2026-12-03 04:04:05.826'),
('582d7dde-c5d6-4246-8c14-9c8b62668314', 'masters.manage', 'Kelola Master', NULL, 1, '2026-12-03 04:04:05.804'),
('836da7bb-7366-469a-8fa3-48742f895676', 'transactions.edit', 'Edit Transaksi', NULL, 1, '2026-12-03 04:04:05.783'),
('864a95f5-0d70-40d4-9bf1-fb193d2c2c65', 'explorer.sandbox', 'Preview Excel Sementara', NULL, 1, '2026-12-03 04:04:05.752'),
('91c00f07-1a36-4fdd-97f7-8135a6741112', 'masters.reset.depo-cabang', 'Reset Departemen', NULL, 0, '2026-12-03 04:04:05.817'),
('bc4a1324-0e43-463c-8826-9700ed02e710', 'transactions.create', 'Buat Transaksi', NULL, 1, '2026-12-03 04:04:05.779'),
('bed16ddc-b8f6-4ef2-961c-9df513fccaa9', 'imports.rollback', 'Batalkan Import', NULL, 0, '2026-12-03 04:04:05.772'),
('c3211472-2e7a-4d17-b9c1-934ce88bce64', 'shares.manage', 'Kelola Share Link', NULL, 0, '2026-12-03 04:04:05.829'),
('cfe7ebe4-2b19-4a47-856f-45c346dce247', 'transactions.overwrite', 'Overwrite Transaksi', NULL, 1, '2026-12-03 04:04:05.788'),
('d112d7e0-636c-4091-bfec-182b56696611', 'transactions.restore', 'Restore Transaksi', NULL, 1, '2026-12-03 04:04:05.794'),
('db1d66cf-07e2-41c7-8460-59e80d483b30', 'explorer.export', 'Export Data', NULL, 1, '2026-12-03 04:04:05.758'),
('e7282cae-2010-4ebd-9f87-9b63549a685b', 'audit.view', 'Lihat Audit', NULL, 1, '2026-12-03 04:04:05.823'),
('e747cb9d-f626-439f-bccf-02468155bafc', 'masters.reset.accounts', 'Reset COA', NULL, 0, '2026-12-03 04:04:05.808'),
('eefa3fb6-c71c-4144-a7fd-7dc6e443a4ca', 'transactions.reset.period', 'Reset Transaksi per Bulan', NULL, 0, '2026-12-03 04:04:05.796'),
('fef70f50-eee0-46ca-ab7b-a6cb237dbb53', 'imports.validation.override', 'Override Validasi Import', NULL, 0, '2026-12-03 04:04:05.776');

-- --------------------------------------------------------

--
-- Table structure for table `pic_mappings`
--

CREATE TABLE `pic_mappings` (
  `id` char(36) NOT NULL,
  `name` varchar(150) NOT NULL,
  `normalized_name` varchar(150) NOT NULL,
  `department_id` char(36) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `reports`
--

CREATE TABLE `reports` (
  `id` char(36) NOT NULL,
  `year` smallint UNSIGNED NOT NULL,
  `month` tinyint UNSIGNED NOT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `saved_views`
--

CREATE TABLE `saved_views` (
  `id` char(36) NOT NULL,
  `owner_user_id` char(36) NOT NULL,
  `name` varchar(160) NOT NULL,
  `description` text,
  `view_config` json NOT NULL,
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `sequelizedata`
--

CREATE TABLE `sequelizedata` (
  `name` varchar(255) COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Dumping data for table `sequelizedata`
--

INSERT INTO `sequelizedata` (`name`) VALUES
('20261029041607-seed-admin.cjs');

-- --------------------------------------------------------

--
-- Table structure for table `sequelizemeta`
--

CREATE TABLE `sequelizemeta` (
  `name` varchar(255) COLLATE utf8mb3_unicode_ci NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_unicode_ci;

--
-- Dumping data for table `sequelizemeta`
--

INSERT INTO `sequelizemeta` (`name`) VALUES
('20261029034508-create-reports.cjs'),
('20261029034509-create-departments.cjs'),
('20261029034510-create-accounts.cjs'),
('20261029034511-create-users.cjs'),
('20261029034512-create-permissions.cjs'),
('20261029034513-create-pic_mappings.cjs'),
('20261029034514-create-user_permissions.cjs'),
('20261029034515-create-saved_views.cjs'),
('20261029034516-create-share_links.cjs'),
('20261029034517-create-share_link_permissions.cjs'),
('20261029034518-create-access_sessions.cjs'),
('20261029034519-create-access_audit_logs.cjs'),
('20261029034520-create-import_batches.cjs'),
('20261029034521-create-transactions.cjs'),
('20261029034522-create-import_rows.cjs'),
('20261029034523-create-transaction_revisions.cjs'),
('20261029034524-create-master_revisions.cjs'),
('20261111143700-add-depo-cabang-to-transactions.cjs'),
('20261111190000-add-kop-origin-and-branch-master.cjs'),
('20261111230000-opening-balance-per-file.cjs'),
('20261111234000-add-user-origin-scope.cjs'),
('20261113120000-create-kop_origin_masters.cjs'),
('20261126120000-rename-division-and-department-masters.cjs'),
('20261130150000-add-transaction-ledger-sequence.cjs'),
('20261130160000-add-ledger-position.cjs'),
('20261201120000-add-account-additional-fields.cjs'),
('20261201130000-add-department-fina-fields.cjs');

-- --------------------------------------------------------

--
-- Table structure for table `share_links`
--

CREATE TABLE `share_links` (
  `id` char(36) NOT NULL,
  `token_hash` varchar(64) NOT NULL,
  `recipient_label` varchar(160) NOT NULL,
  `created_by_user_id` char(36) NOT NULL,
  `saved_view_id` char(36) DEFAULT NULL,
  `scope_type` enum('all','report') NOT NULL DEFAULT 'all',
  `scope_report_id` char(36) DEFAULT NULL,
  `expires_at` datetime(3) DEFAULT NULL,
  `revoked_at` datetime(3) DEFAULT NULL,
  `last_used_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `share_link_permissions`
--

CREATE TABLE `share_link_permissions` (
  `id` char(36) NOT NULL,
  `share_link_id` char(36) NOT NULL,
  `permission_id` char(36) NOT NULL,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `transactions`
--

CREATE TABLE `transactions` (
  `id` char(36) NOT NULL,
  `report_id` char(36) NOT NULL,
  `transaction_date` date NOT NULL,
  `period` varchar(20) NOT NULL,
  `record_type` enum('transaction','opening_balance') NOT NULL DEFAULT 'transaction',
  `pic_name` varchar(150) DEFAULT NULL,
  `department_id` char(36) DEFAULT NULL,
  `department_name_snapshot` varchar(150) DEFAULT NULL,
  `account_id` char(36) DEFAULT NULL,
  `account_code_snapshot` varchar(40) DEFAULT NULL,
  `account_name_snapshot` varchar(180) DEFAULT NULL,
  `description` text NOT NULL,
  `reference_no` varchar(120) DEFAULT NULL,
  `debit` decimal(18,2) NOT NULL DEFAULT '0.00',
  `credit` decimal(18,2) NOT NULL DEFAULT '0.00',
  `reported_balance` decimal(18,2) DEFAULT NULL,
  `initial_fingerprint` varchar(64) NOT NULL,
  `current_fingerprint` varchar(64) NOT NULL,
  `revision_fingerprint` varchar(64) NOT NULL,
  `fingerprint_scheme` smallint UNSIGNED NOT NULL DEFAULT '1',
  `version` int UNSIGNED NOT NULL DEFAULT '1',
  `origin_import_batch_id` char(36) DEFAULT NULL,
  `deleted_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `active_opening_report_id` char(36) GENERATED ALWAYS AS ((case when ((`record_type` = _utf8mb4'opening_balance') and (`deleted_at` is null)) then rtrim(`report_id`) else NULL end)) STORED,
  `depo_cabang` varchar(150) DEFAULT NULL,
  `asal_kop` varchar(150) DEFAULT NULL,
  `active_opening_asal_kop` varchar(150) GENERATED ALWAYS AS ((case when ((`record_type` = _utf8mb4'opening_balance') and (`deleted_at` is null)) then coalesce(`asal_kop`,_utf8mb4'') else NULL end)) STORED,
  `active_opening_file_key` char(64) DEFAULT NULL,
  `ledger_sequence` bigint UNSIGNED NOT NULL,
  `ledger_position` bigint UNSIGNED NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Keep the opening-balance uniqueness key updated on MariaDB hosting.
DELIMITER $$
CREATE TRIGGER `transactions_opening_key_before_insert` BEFORE INSERT ON `transactions` FOR EACH ROW
BEGIN
  SET NEW.`active_opening_file_key` = (case when ((NEW.`record_type` = _utf8mb4'opening_balance') and (NEW.`deleted_at` is null)) then sha2((case when (NEW.`origin_import_batch_id` is not null) then concat(_utf8mb4'batch:',rtrim(NEW.`origin_import_batch_id`)) else concat(_utf8mb4'legacy:',rtrim(NEW.`report_id`),_utf8mb4':',coalesce(NEW.`asal_kop`,_utf8mb4'')) end),256) else NULL end);
END$$
CREATE TRIGGER `transactions_opening_key_before_update` BEFORE UPDATE ON `transactions` FOR EACH ROW
BEGIN
  SET NEW.`active_opening_file_key` = (case when ((NEW.`record_type` = _utf8mb4'opening_balance') and (NEW.`deleted_at` is null)) then sha2((case when (NEW.`origin_import_batch_id` is not null) then concat(_utf8mb4'batch:',rtrim(NEW.`origin_import_batch_id`)) else concat(_utf8mb4'legacy:',rtrim(NEW.`report_id`),_utf8mb4':',coalesce(NEW.`asal_kop`,_utf8mb4'')) end),256) else NULL end);
END$$
DELIMITER ;

-- --------------------------------------------------------

--
-- Table structure for table `transaction_revisions`
--

CREATE TABLE `transaction_revisions` (
  `id` char(36) NOT NULL,
  `transaction_id` char(36) NOT NULL,
  `version` int UNSIGNED NOT NULL,
  `action` enum('create','update','overwrite','soft_delete','restore','rollback') NOT NULL,
  `source` enum('web','import','rollback') NOT NULL,
  `before_data` json DEFAULT NULL,
  `after_data` json NOT NULL,
  `previous_fingerprint` varchar(64) DEFAULT NULL,
  `new_fingerprint` varchar(64) NOT NULL,
  `import_row_id` char(36) DEFAULT NULL,
  `access_session_id` char(36) NOT NULL,
  `actor_label_snapshot` varchar(180) NOT NULL,
  `compensates_revision_id` char(36) DEFAULT NULL,
  `reason` text,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` char(36) NOT NULL,
  `username` varchar(80) NOT NULL,
  `display_name` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `last_login_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `origin_scope` json DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `username`, `display_name`, `password_hash`, `is_active`, `last_login_at`, `created_at`, `updated_at`, `origin_scope`) VALUES
('154e3836-a738-4757-934a-a0def7e4e7bf', 'admin', 'Administrator', '$2a$12$1ltLrfJzW4YDneULtqKBGuHYEL1TGTwg1jF59ZJsXUbGqWJKuQBb6', 1, NULL, '2026-12-03 04:04:13.340', '2026-12-03 04:04:13.340', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `user_permissions`
--

CREATE TABLE `user_permissions` (
  `id` char(36) NOT NULL,
  `user_id` char(36) NOT NULL,
  `permission_id` char(36) NOT NULL,
  `created_at` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

--
-- Dumping data for table `user_permissions`
--

INSERT INTO `user_permissions` (`id`, `user_id`, `permission_id`, `created_at`) VALUES
('0fdd04b8-95c2-4eef-8533-0d4efb4364d6', '154e3836-a738-4757-934a-a0def7e4e7bf', 'e7282cae-2010-4ebd-9f87-9b63549a685b', '2026-12-03 04:04:13.340'),
('1688e9de-90b7-43fc-8d0d-e310df181527', '154e3836-a738-4757-934a-a0def7e4e7bf', '3b3e832c-8f92-45bf-8b79-c12ea72e59ed', '2026-12-03 04:04:13.340'),
('1c4555b6-66ae-4f30-bc0a-1d29907bead4', '154e3836-a738-4757-934a-a0def7e4e7bf', '0956e22b-93f7-4753-ab3b-908415346cf0', '2026-12-03 04:04:13.340'),
('2af36b2a-1046-4f02-b502-8c9704e4d69f', '154e3836-a738-4757-934a-a0def7e4e7bf', 'db1d66cf-07e2-41c7-8460-59e80d483b30', '2026-12-03 04:04:13.340'),
('2d6d2430-5bb1-4adf-ae6f-9d630611dcbf', '154e3836-a738-4757-934a-a0def7e4e7bf', '836da7bb-7366-469a-8fa3-48742f895676', '2026-12-03 04:04:13.340'),
('42eb75ee-f189-4103-91d4-3b4ca6e3ecc4', '154e3836-a738-4757-934a-a0def7e4e7bf', 'cfe7ebe4-2b19-4a47-856f-45c346dce247', '2026-12-03 04:04:13.340'),
('44339ea5-0a75-403a-aaf3-2400f074b6b5', '154e3836-a738-4757-934a-a0def7e4e7bf', 'c3211472-2e7a-4d17-b9c1-934ce88bce64', '2026-12-03 04:04:13.340'),
('49b78086-ba4b-4aad-9fa2-11449ce61123', '154e3836-a738-4757-934a-a0def7e4e7bf', 'fef70f50-eee0-46ca-ab7b-a6cb237dbb53', '2026-12-03 04:04:13.340'),
('55b37418-cae7-4e1b-8519-9eb7c5c8e737', '154e3836-a738-4757-934a-a0def7e4e7bf', '137491c0-0b69-44f0-93a0-439bacf11daf', '2026-12-03 04:04:13.340'),
('59617481-3c03-4c92-8cdc-5c5236475c07', '154e3836-a738-4757-934a-a0def7e4e7bf', 'e747cb9d-f626-439f-bccf-02468155bafc', '2026-12-03 04:04:13.340'),
('5e49d83b-80c9-4c97-a924-c8e14a2de2ea', '154e3836-a738-4757-934a-a0def7e4e7bf', 'd112d7e0-636c-4091-bfec-182b56696611', '2026-12-03 04:04:13.340'),
('5eb7c9f7-7f6b-4782-ba8f-677661557cdc', '154e3836-a738-4757-934a-a0def7e4e7bf', '223cf10e-f37e-4edf-bb15-5a2136143ae0', '2026-12-03 04:04:13.340'),
('63cf260c-655a-4100-82b6-d11643459fd4', '154e3836-a738-4757-934a-a0def7e4e7bf', '0182d319-8392-49ee-b041-0b24e50ae381', '2026-12-03 04:04:13.340'),
('702a0662-a90e-4c5c-9961-70e27182fa67', '154e3836-a738-4757-934a-a0def7e4e7bf', '54b3fa05-f3a8-4e7b-b994-23adcc800db1', '2026-12-03 04:04:13.340'),
('a579c8f5-f76f-4a81-94fc-c0f914a3ead3', '154e3836-a738-4757-934a-a0def7e4e7bf', '32a9e8c3-062d-431b-be4d-926166c882e2', '2026-12-03 04:04:13.340'),
('a583a6d5-7555-44fb-8e58-d9b99876ab0c', '154e3836-a738-4757-934a-a0def7e4e7bf', '3957a5b9-dc1a-4af9-a254-ea42a2d59d23', '2026-12-03 04:04:13.340'),
('b0b9e818-5120-4a0e-b3e4-b7eab98ff181', '154e3836-a738-4757-934a-a0def7e4e7bf', '582d7dde-c5d6-4246-8c14-9c8b62668314', '2026-12-03 04:04:13.340'),
('b9c1aa80-33a1-42b9-99f5-0b64c1ad3578', '154e3836-a738-4757-934a-a0def7e4e7bf', 'bed16ddc-b8f6-4ef2-961c-9df513fccaa9', '2026-12-03 04:04:13.340'),
('bd273e15-5cb2-4265-afd9-fa9fafef9652', '154e3836-a738-4757-934a-a0def7e4e7bf', '2ac073c3-69a7-4497-8eb8-fd3d8aac9aea', '2026-12-03 04:04:13.340'),
('c318311d-5c09-4e2a-9e51-ebd783bffd54', '154e3836-a738-4757-934a-a0def7e4e7bf', 'bc4a1324-0e43-463c-8826-9700ed02e710', '2026-12-03 04:04:13.340'),
('c96d5cb9-f715-4dce-b63c-f185db1efbf8', '154e3836-a738-4757-934a-a0def7e4e7bf', '864a95f5-0d70-40d4-9bf1-fb193d2c2c65', '2026-12-03 04:04:13.340'),
('d56a8f00-14fa-4c76-9fd0-14c53aee300f', '154e3836-a738-4757-934a-a0def7e4e7bf', '91c00f07-1a36-4fdd-97f7-8135a6741112', '2026-12-03 04:04:13.340'),
('d8ee643b-8a7e-4d96-b4aa-9ba5763de394', '154e3836-a738-4757-934a-a0def7e4e7bf', 'eefa3fb6-c71c-4144-a7fd-7dc6e443a4ca', '2026-12-03 04:04:13.340'),
('d9937ceb-6114-42f8-a208-a27f87242576', '154e3836-a738-4757-934a-a0def7e4e7bf', '358ce4d1-422a-44ba-a4bd-a01f886d6457', '2026-12-03 04:04:13.340'),
('f242c387-758c-4955-a249-f987584ad65f', '154e3836-a738-4757-934a-a0def7e4e7bf', '57d83b47-51fd-4498-841c-4a6281d08d26', '2026-12-03 04:04:13.340');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `access_audit_logs`
--
ALTER TABLE `access_audit_logs`
  ADD PRIMARY KEY (`id`),
  ADD KEY `performed_by_user_id` (`performed_by_user_id`),
  ADD KEY `idx_access_audit_share_created` (`share_link_id`,`created_at`),
  ADD KEY `idx_access_audit_user_created` (`target_user_id`,`created_at`),
  ADD KEY `idx_access_audit_session` (`access_session_id`),
  ADD KEY `idx_access_audit_event_created` (`event_type`,`created_at`);

--
-- Indexes for table `access_sessions`
--
ALTER TABLE `access_sessions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_access_sessions_access_hash` (`session_token_hash`),
  ADD UNIQUE KEY `uq_access_sessions_refresh_hash` (`refresh_token_hash`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `share_link_id` (`share_link_id`),
  ADD KEY `idx_access_sessions_expires_revoked` (`expires_at`,`revoked_at`);

--
-- Indexes for table `accounts`
--
ALTER TABLE `accounts`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_accounts_code` (`code`);

--
-- Indexes for table `department_masters`
--
ALTER TABLE `department_masters`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_depo_cabang_master_name` (`normalized_name`);

--
-- Indexes for table `divisions`
--
ALTER TABLE `divisions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_departments_normalized_name` (`normalized_name`);

--
-- Indexes for table `import_batches`
--
ALTER TABLE `import_batches`
  ADD PRIMARY KEY (`id`),
  ADD KEY `initiated_by_user_id` (`initiated_by_user_id`),
  ADD KEY `access_session_id` (`access_session_id`),
  ADD KEY `rollback_session_id` (`rollback_session_id`),
  ADD KEY `idx_batches_report_status_created` (`report_id`,`status`,`created_at`),
  ADD KEY `idx_batches_file_hash` (`file_sha256`),
  ADD KEY `idx_batches_link` (`initiated_by_share_link_id`);

--
-- Indexes for table `import_rows`
--
ALTER TABLE `import_rows`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_import_row_position` (`import_batch_id`,`row_number`),
  ADD KEY `matched_transaction_id` (`matched_transaction_id`),
  ADD KEY `decided_by_session_id` (`decided_by_session_id`),
  ADD KEY `idx_import_rows_tx` (`transaction_id`),
  ADD KEY `idx_import_rows_hash` (`exact_fingerprint`),
  ADD KEY `idx_import_rows_match` (`match_status`);

--
-- Indexes for table `kop_origin_masters`
--
ALTER TABLE `kop_origin_masters`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_kop_origin_master_name` (`normalized_name`);

--
-- Indexes for table `master_revisions`
--
ALTER TABLE `master_revisions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_master_revision_version` (`entity_type`,`entity_id`,`version`),
  ADD KEY `import_row_id` (`import_row_id`),
  ADD KEY `access_session_id` (`access_session_id`),
  ADD KEY `compensates_revision_id` (`compensates_revision_id`),
  ADD KEY `idx_master_revisions_batch` (`import_batch_id`);

--
-- Indexes for table `permissions`
--
ALTER TABLE `permissions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_permissions_code` (`code`);

--
-- Indexes for table `pic_mappings`
--
ALTER TABLE `pic_mappings`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_pic_mappings_name_department` (`normalized_name`,`department_id`),
  ADD KEY `department_id` (`department_id`);

--
-- Indexes for table `reports`
--
ALTER TABLE `reports`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_reports_year_month` (`year`,`month`);

--
-- Indexes for table `saved_views`
--
ALTER TABLE `saved_views`
  ADD PRIMARY KEY (`id`),
  ADD KEY `idx_saved_views_owner_deleted` (`owner_user_id`,`deleted_at`);

--
-- Indexes for table `sequelizedata`
--
ALTER TABLE `sequelizedata`
  ADD PRIMARY KEY (`name`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `sequelizemeta`
--
ALTER TABLE `sequelizemeta`
  ADD PRIMARY KEY (`name`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `share_links`
--
ALTER TABLE `share_links`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_share_links_token_hash` (`token_hash`),
  ADD KEY `idx_share_links_creator_revoked` (`created_by_user_id`,`revoked_at`),
  ADD KEY `idx_share_links_view` (`saved_view_id`),
  ADD KEY `idx_share_links_scope_report` (`scope_report_id`);

--
-- Indexes for table `share_link_permissions`
--
ALTER TABLE `share_link_permissions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_share_link_permissions_pair` (`share_link_id`,`permission_id`),
  ADD KEY `permission_id` (`permission_id`);

--
-- Indexes for table `transactions`
--
ALTER TABLE `transactions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_transactions_ledger_sequence` (`ledger_sequence`),
  ADD UNIQUE KEY `uq_tx_active_opening_file` (`active_opening_file_key`),
  ADD KEY `idx_tx_report_period_date` (`report_id`,`period`,`transaction_date`),
  ADD KEY `idx_tx_report_deleted` (`report_id`,`deleted_at`),
  ADD KEY `idx_tx_account` (`account_id`),
  ADD KEY `idx_tx_department` (`department_id`),
  ADD KEY `idx_tx_ref` (`reference_no`),
  ADD KEY `idx_tx_exact` (`current_fingerprint`),
  ADD KEY `idx_tx_revision` (`revision_fingerprint`),
  ADD KEY `idx_tx_origin` (`origin_import_batch_id`),
  ADD KEY `idx_transactions_ledger_position` (`report_id`,`transaction_date`,`ledger_position`);

--
-- Indexes for table `transaction_revisions`
--
ALTER TABLE `transaction_revisions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_tx_revision_version` (`transaction_id`,`version`),
  ADD KEY `access_session_id` (`access_session_id`),
  ADD KEY `compensates_revision_id` (`compensates_revision_id`),
  ADD KEY `idx_tx_revision_timeline` (`transaction_id`,`created_at`),
  ADD KEY `idx_tx_revision_import_row` (`import_row_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_users_username` (`username`);

--
-- Indexes for table `user_permissions`
--
ALTER TABLE `user_permissions`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_user_permissions_user_permission` (`user_id`,`permission_id`),
  ADD KEY `permission_id` (`permission_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `transactions`
--
ALTER TABLE `transactions`
  MODIFY `ledger_sequence` bigint UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `access_audit_logs`
--
ALTER TABLE `access_audit_logs`
  ADD CONSTRAINT `access_audit_logs_ibfk_1` FOREIGN KEY (`share_link_id`) REFERENCES `share_links` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `access_audit_logs_ibfk_2` FOREIGN KEY (`target_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `access_audit_logs_ibfk_3` FOREIGN KEY (`performed_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `access_audit_logs_ibfk_4` FOREIGN KEY (`access_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `access_sessions`
--
ALTER TABLE `access_sessions`
  ADD CONSTRAINT `access_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `access_sessions_ibfk_2` FOREIGN KEY (`share_link_id`) REFERENCES `share_links` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `import_batches`
--
ALTER TABLE `import_batches`
  ADD CONSTRAINT `import_batches_ibfk_1` FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_batches_ibfk_2` FOREIGN KEY (`initiated_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_batches_ibfk_3` FOREIGN KEY (`initiated_by_share_link_id`) REFERENCES `share_links` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_batches_ibfk_4` FOREIGN KEY (`access_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_batches_ibfk_5` FOREIGN KEY (`rollback_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `import_rows`
--
ALTER TABLE `import_rows`
  ADD CONSTRAINT `import_rows_ibfk_1` FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_rows_ibfk_2` FOREIGN KEY (`matched_transaction_id`) REFERENCES `transactions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_rows_ibfk_3` FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `import_rows_ibfk_4` FOREIGN KEY (`decided_by_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `master_revisions`
--
ALTER TABLE `master_revisions`
  ADD CONSTRAINT `master_revisions_ibfk_1` FOREIGN KEY (`import_batch_id`) REFERENCES `import_batches` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `master_revisions_ibfk_2` FOREIGN KEY (`import_row_id`) REFERENCES `import_rows` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `master_revisions_ibfk_3` FOREIGN KEY (`access_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `master_revisions_ibfk_4` FOREIGN KEY (`compensates_revision_id`) REFERENCES `master_revisions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `pic_mappings`
--
ALTER TABLE `pic_mappings`
  ADD CONSTRAINT `pic_mappings_ibfk_1` FOREIGN KEY (`department_id`) REFERENCES `divisions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `saved_views`
--
ALTER TABLE `saved_views`
  ADD CONSTRAINT `saved_views_ibfk_1` FOREIGN KEY (`owner_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `share_links`
--
ALTER TABLE `share_links`
  ADD CONSTRAINT `share_links_ibfk_1` FOREIGN KEY (`created_by_user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `share_links_ibfk_2` FOREIGN KEY (`saved_view_id`) REFERENCES `saved_views` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `share_links_ibfk_3` FOREIGN KEY (`scope_report_id`) REFERENCES `reports` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `share_link_permissions`
--
ALTER TABLE `share_link_permissions`
  ADD CONSTRAINT `share_link_permissions_ibfk_1` FOREIGN KEY (`share_link_id`) REFERENCES `share_links` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `share_link_permissions_ibfk_2` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `transactions`
--
ALTER TABLE `transactions`
  ADD CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`report_id`) REFERENCES `reports` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`department_id`) REFERENCES `divisions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `transactions_ibfk_3` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `transactions_ibfk_4` FOREIGN KEY (`origin_import_batch_id`) REFERENCES `import_batches` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `transaction_revisions`
--
ALTER TABLE `transaction_revisions`
  ADD CONSTRAINT `transaction_revisions_ibfk_1` FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `transaction_revisions_ibfk_2` FOREIGN KEY (`import_row_id`) REFERENCES `import_rows` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `transaction_revisions_ibfk_3` FOREIGN KEY (`access_session_id`) REFERENCES `access_sessions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `transaction_revisions_ibfk_4` FOREIGN KEY (`compensates_revision_id`) REFERENCES `transaction_revisions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

--
-- Constraints for table `user_permissions`
--
ALTER TABLE `user_permissions`
  ADD CONSTRAINT `user_permissions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT `user_permissions_ibfk_2` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
