import { useNavigate } from "react-router-dom";
import { FileEarmarkSpreadsheet, Sliders, BarChartLine, Lightbulb, ArrowRight } from "react-bootstrap-icons";

function GetStarted() {
  const navigate = useNavigate();

  const features = [
    {
      icon: <FileEarmarkSpreadsheet size={28} />,
      title: "Upload Excel",
      desc: "Cukup unggah file laporan kas operasional, tanpa perlu format ribet.",
    },
    {
      icon: <Sliders size={28} />,
      title: "Filter Fleksibel",
      desc: "Saring data berdasarkan periode, kategori, atau kriteria lain sesuai kebutuhan.",
    },
    {
      icon: <BarChartLine size={28} />,
      title: "Visualisasi Interaktif",
      desc: "Ubah tampilan data jadi tabel atau grafik hanya dengan sekali klik.",
    },
    {
      icon: <Lightbulb size={28} />,
      title: "Temukan Insight",
      desc: "Lihat pola dan tren yang sebelumnya tersembunyi di balik data mentah.",
    },
  ];

  return (
    <div className="kop-getstarted">
      {/* Hero Section */}
      <section className="kop-hero d-flex align-items-center">
        <div className="container py-5">
          <div className="row align-items-center gy-5">
            <div className="col-lg-6">
              <span className="badge kop-badge mb-3">PT Dagsap Endura Eatore</span>
              <h1 className="display-4 fw-bold mb-3 kop-title">KOP Explorer</h1>
              <p className="lead text-secondary mb-4">
                Ubah laporan kas operasional dari file Excel menjadi dashboard interaktif. Filter, jelajahi, dan temukan
                insight dari data lo dengan lebih mudah.
              </p>
              <button
                className="btn btn-lg kop-btn-primary d-inline-flex align-items-center gap-2"
                onClick={() => navigate("/dashboard")}
              >
                Mulai Sekarang
                <ArrowRight size={20} />
              </button>
            </div>

            <div className="col-lg-6">
              <div className="kop-hero-visual">
                <div className="kop-card-float kop-card-1 shadow">
                  <BarChartLine size={22} className="text-primary" />
                  <div className="mt-2 fw-semibold">Laporan Real-time</div>
                  <div className="text-secondary small">Update otomatis</div>
                </div>
                <div className="kop-card-float kop-card-2 shadow">
                  <Sliders size={22} className="text-primary" />
                  <div className="mt-2 fw-semibold">Filter Aktif</div>
                  <div className="text-secondary small">4 kategori terpilih</div>
                </div>
                <div className="kop-hero-illustration">
                  <FileEarmarkSpreadsheet size={120} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-5 bg-white">
        <div className="container py-4">
          <div className="text-center mb-5">
            <h2 className="fw-bold mb-2">Kenapa Pakai KOP Explorer?</h2>
            <p className="text-secondary">Semua yang lo butuhin buat baca data kas operasional dengan cepat</p>
          </div>

          <div className="row g-4">
            {features.map((feature, idx) => (
              <div className="col-md-6 col-lg-3" key={idx}>
                <div className="kop-feature-card h-100 p-4 rounded-4">
                  <div className="kop-icon-wrap mb-3">{feature.icon}</div>
                  <h5 className="fw-semibold mb-2">{feature.title}</h5>
                  <p className="text-secondary small mb-0">{feature.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="kop-cta py-5">
        <div className="container text-center py-4">
          <h2 className="fw-bold text-white mb-3">Siap eksplorasi datanya?</h2>
          <p className="text-white-50 mb-4">
            Upload file Excel kas operasional lo dan mulai temukan insight dalam hitungan menit.
          </p>
          <button
            className="btn btn-lg btn-light fw-semibold d-inline-flex align-items-center gap-2"
            onClick={() => navigate("/dashboard")}
          >
            Buka Dashboard
            <ArrowRight size={20} />
          </button>
        </div>
      </section>

      <style>{`
        .kop-getstarted {
          font-family: 'Segoe UI', system-ui, sans-serif;
        }

        .kop-hero {
          background: linear-gradient(180deg, #EAF1FB 0%, #ffffff 100%);
          min-height: 90vh;
        }

        .kop-badge {
          background-color: #0B4DBA;
          color: #fff;
          font-weight: 500;
          padding: 0.5rem 1rem;
          border-radius: 999px;
          font-size: 0.8rem;
        }

        .kop-title {
          color: #08388A;
          letter-spacing: -0.02em;
        }

        .kop-btn-primary {
          background-color: #0B4DBA;
          border: none;
          color: #fff;
          padding: 0.75rem 1.75rem;
          border-radius: 12px;
          font-weight: 600;
          transition: all 0.2s ease;
        }

        .kop-btn-primary:hover {
          background-color: #08388A;
          color: #fff;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(11, 77, 186, 0.25);
        }

        .kop-hero-visual {
          position: relative;
          height: 400px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .kop-hero-illustration {
          color: #0B4DBA;
          opacity: 0.15;
        }

        .kop-card-float {
          position: absolute;
          background: #fff;
          border-radius: 16px;
          padding: 1rem 1.25rem;
          min-width: 180px;
        }

        .kop-card-1 {
          top: 10%;
          left: 0;
          animation: float 3s ease-in-out infinite;
        }

        .kop-card-2 {
          bottom: 10%;
          right: 0;
          animation: float 3s ease-in-out infinite 1.5s;
        }

        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-12px); }
        }

        .kop-feature-card {
          background-color: #F8FAFD;
          border: 1px solid #EAF1FB;
          transition: all 0.25s ease;
        }

        .kop-feature-card:hover {
          background-color: #EAF1FB;
          transform: translateY(-4px);
          box-shadow: 0 10px 25px rgba(11, 77, 186, 0.1);
        }

        .kop-icon-wrap {
          width: 52px;
          height: 52px;
          border-radius: 14px;
          background-color: #EAF1FB;
          color: #0B4DBA;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .kop-cta {
          background: linear-gradient(135deg, #0B4DBA 0%, #08388A 100%);
        }

        @media (max-width: 991px) {
          .kop-hero-visual {
            height: 280px;
          }
          .kop-card-float {
            min-width: 140px;
            padding: 0.75rem 1rem;
          }
        }
      `}</style>
    </div>
  );
}

export default GetStarted;
