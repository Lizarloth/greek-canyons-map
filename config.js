// Ρυθμίσεις σύνδεσης με το Supabase (για τα check-in).
// Βάλε εδώ το Project URL και το Publishable key από: Supabase → Project Settings → API Keys.
// Το publishable key είναι φτιαγμένο για να είναι δημόσιο. ΠΟΤΕ μην βάλεις εδώ το secret / service_role key.
window.CANYON_CONFIG = {
  supabaseUrl: "",
  supabaseKey: "",
  emailLogin: false, // true μόνο αν έχει ρυθμιστεί δικό σας SMTP στο Supabase
};
