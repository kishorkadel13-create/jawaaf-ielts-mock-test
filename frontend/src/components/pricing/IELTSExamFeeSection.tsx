import { useEffect, useRef, type CSSProperties } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { Reveal } from '../homepage/ScrollReveal';
import assets from './idpAssets.generated.json';
import './ieltsExamFeeSection.css';

const idpAssets: { logo: string | null; certificate: string | null; certificateSize: { width: number; height: number } | null } = assets;

export const examFees = {
  effectiveDate: '1 January 2027',
  exams: [
    ['IELTS Academic · Computer', 'NPR 39,500'],
    ['IELTS General Training · Computer', 'NPR 39,500'],
    ['IELTS on Computer · Writing on Paper', 'NPR 39,500'],
    ['IELTS for UKVI · Computer', 'NPR 39,500'],
    ['IELTS Life Skills · A1 / B1', 'NPR 32,000'],
  ],
  reviews: [
    ['One Skill Retake · Includes UKVI', 'NPR 25,000'],
    ['Enquiry on Results · One Skill Retake', 'NPR 14,000'],
    ['Enquiry on Results · IELTS, UKVI & Life Skills', 'NPR 21,000'],
  ],
};

function FeeTable({ rows, label, start = 0 }: { rows: string[][]; label: string; start?: number }) {
  return <Reveal className="ef-table-reveal">
    <table className="ef-table" aria-label={label}>
      <thead><tr><th scope="col"><span className="ef-sr-only">Examination or service</span></th>
        <th scope="col"><span className="ef-sr-only">Fee in Nepalese rupees</span></th></tr></thead>
      <tbody>{rows.map(([name, fee], index) => <tr key={name} style={{ '--row': index + start } as CSSProperties}>
        <th scope="row">{name}</th><td>{fee}</td>
      </tr>)}</tbody>
    </table>
  </Reveal>;
}

export function CertificateLightbox({ src, width, height }: { src: string; width: number; height: number }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousOverflow = useRef<string | null>(null);
  const unlock = () => {
    if (previousOverflow.current !== null) {
      document.body.style.overflow = previousOverflow.current;
      previousOverflow.current = null;
    }
  };
  useEffect(() => () => {
    if (previousOverflow.current !== null) document.body.style.overflow = previousOverflow.current;
  }, []);
  const open = () => {
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  };
  return <>
    <button ref={trigger} type="button" className="ef-certificate-trigger" onClick={open} aria-label="Enlarge IDP IELTS partnership certificate">
      <img src={src} width={width} height={height} alt="Jawaaf Consulting Academy IDP IELTS partnership certificate" loading="lazy" decoding="async"/>
    </button>
    <dialog ref={dialog} className="ef-lightbox" aria-label="IDP IELTS partnership certificate"
      onClose={() => { unlock(); trigger.current?.focus({ preventScroll: true }); }}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <button className="ef-lightbox-close" type="button" aria-label="Close certificate" onClick={() => dialog.current?.close()}><X size={24} aria-hidden="true"/></button>
      <img src={src} width={width} height={height} alt="Jawaaf Consulting Academy IDP IELTS partnership certificate"/>
    </dialog>
  </>;
}

export function IELTSPartnerPresentation({ logo, certificate, size }: { logo: string; certificate: string; size: { width: number; height: number } }) {
  return <Reveal className="ef-partner-reveal">
    <div className="ef-partner">
      <div className="ef-partner-heading"><h3>Our Official IELTS Partner</h3><img src={logo} width="1610" height="290" alt="IDP IELTS"/></div>
      <CertificateLightbox src={certificate} {...size}/>
    </div>
  </Reveal>;
}

export default function IELTSExamFeeSection() {
  const hasPartner = Boolean(idpAssets.logo && idpAssets.certificate && idpAssets.certificateSize);
  return <section className={'ef-section' + (hasPartner ? ' has-partner' : '')} id="ielts-exam-fees-nepal" aria-labelledby="exam-fees-title">
    <div className="ps-container ef-layout">
      <div className="ef-fees">
        <Reveal className="ef-intro-reveal">
          <p className="ef-eyebrow">IDP Nepal / 2027</p>
          <h2 id="exam-fees-title">IELTS exam fees <span>in Nepal</span></h2>
          <p className="ef-date">For bookings made and paid for on or after <strong>{examFees.effectiveDate}.</strong></p>
        </Reveal>
        <FeeTable rows={examFees.exams} label="IELTS examination fees in Nepal"/>
        <Reveal className="ef-review-heading"><h3>Retake and result review fees</h3></Reveal>
        <FeeTable rows={examFees.reviews} label="IELTS retake and result review fees" start={5}/>
      <a className="ef-book-button" href="https://wa.me/9779812311390?text=Hello%20Jawaaf%2C%20I%20would%20like%20to%20book%20IELTS." target="_blank" rel="noopener noreferrer">
        <MessageCircle size={19} aria-hidden="true"/> Book IELTS with Jawaaf
      </a>
      </div>
      {idpAssets.logo && idpAssets.certificate && idpAssets.certificateSize &&
        <IELTSPartnerPresentation logo={idpAssets.logo} certificate={idpAssets.certificate} size={idpAssets.certificateSize}/>}
    </div>
  </section>;
}
