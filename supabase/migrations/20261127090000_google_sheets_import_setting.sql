-- Store the admin's configured Google Sheets master spreadsheet URL and last fetch timestamp.
alter table public.store_settings
  add column if not exists google_sheets_import_url text,
  add column if not exists google_sheets_last_fetched_at timestamptz;
