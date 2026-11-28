import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, Printer } from 'lucide-react'
import { learningApi } from '../../api'
import { errorMessage } from '../../api/client'
import { Empty, ErrorBox, PageHeader, PageLoader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { fmtDate } from '../../lib/labels'

export function CertificateList() {
  const [items, setItems] = useState(null)
  useEffect(() => { learningApi.myCertificates().then(setItems) }, [])
  if (!items) return <PageLoader />
  return (
    <div className="page">
      <PageHeader title="Mes certificats" subtitle="Délivrés à la fin de chaque cours réussi." />
      {items.length === 0 ? <Empty title="Aucun certificat pour le moment">Terminez un cours (tous les chapitres validés, quiz avancés réussis) pour l’obtenir.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((c) => (
            <Link key={c.code} to={`/certificates/${c.code}`} className="card flex items-center gap-4 p-5 transition hover:shadow-lg">
              <span className="rounded-2xl bg-amber-50 p-3 text-amber-600"><Award className="h-7 w-7" /></span>
              <div><p className="font-semibold">{c.course}</p><p className="text-xs text-ink-mute">Délivré le {fmtDate(c.issued_at)} · note finale {c.final_score}/10</p></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

/** Certificat imprimable (Ctrl+P → PDF), authenticité vérifiable via le code. */
export function CertificateView() {
  const { code } = useParams()
  const { user } = useAuth()
  const [cert, setCert] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { learningApi.verifyCertificate(code).then(setCert).catch((e) => setError(errorMessage(e, 'Certificat introuvable.'))) }, [code])
  if (error) return <div className="page"><ErrorBox>{error}</ErrorBox></div>
  if (!cert) return <PageLoader />
  return (
    <div className="page max-w-3xl">
      <div className="no-print mb-4 flex justify-between"><Link to="/certificates" className="btn-ghost">← Mes certificats</Link><button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimer / PDF</button></div>
      <div className="relative overflow-hidden rounded-3xl border-[10px] border-double border-secondary-200 bg-white p-10 text-center shadow-card sm:p-14">
        <p className="text-lg font-extrabold"><span className="text-primary-600">Learn</span><span className="text-secondary-600">TEA</span></p>
        <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">Certificat de réussite</h1>
        <p className="mt-8 text-sm text-ink-soft">Ce certificat est décerné à</p>
        <p className="mt-2 text-3xl font-bold text-secondary-700">{user.first_name} {user.last_name}</p>
        <p className="mt-6 text-sm text-ink-soft">pour avoir terminé avec succès le cours</p>
        <p className="mt-2 text-2xl font-semibold">{cert.course}</p>
        <p className="mt-6 text-sm">Note finale : <b>{cert.final_score}/10</b> · Délivré le {fmtDate(cert.issued_at)}</p>
        <p className="mt-10 break-all text-[11px] text-ink-mute">Code de vérification : {code}</p>
        <Award className="pointer-events-none absolute -bottom-6 -right-6 h-40 w-40 text-secondary-50" />
      </div>
    </div>
  )
}
