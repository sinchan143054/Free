import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  DollarSign,
  FileText,
  Info,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { paymentAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, LoadingSpinner } from '../components/LoadingState';
import { extractErrorMessage, formatCurrency, formatDate } from '../utils/formatters';

export default function PaymentsPage() {
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showPaytmPreview, setShowPaytmPreview] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await paymentAPI.summary();
      setSummary(data.summary);
      setTransactions(data.transactions || []);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  if (loading) return <LoadingSpinner label="Loading financial ledger..." />;

  return (
    <section className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">Freelancer Hub Financial Ledger &bull; INR (&#8377;)</span>
            <h1 className="page-title">Payments &amp; Invoices</h1>
            <p className="page-subtitle">
              Track project &amp; service payment intents, 10% platform fee breakdowns, and GST-ready invoices.
            </p>
          </div>
          <span className="badge badge-warning">
            Paytm Gateway: Pending Integration (Demo Mode)
          </span>
        </div>

        <div className="alert alert-info" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 20 }}>
          <Info size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Demonstration Payment Interface:</strong> Paytm is displayed below as the proposed Indian payment method for Freelancer Hub. No real payment credentials are collected, and live transactions, escrow settlement, refunds, and automated payouts are <strong>not active</strong> in this phase.
          </div>
        </div>

        {/* Paytm Proposed Payment Interface */}
        <div className="paytm-demo-box" style={{ marginBottom: 26, flexDirection: 'column', alignItems: 'stretch', gap: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '4px 10px',
                    borderRadius: 8,
                    background: '#002970',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '0.88rem',
                    letterSpacing: '-0.01em',
                  }}
                >
                  Pay<span style={{ color: '#00BAF2' }}>tm</span>
                </span>
                <strong style={{ fontSize: '1.08rem', color: '#002970' }}>
                  Paytm Business Gateway (INR &#8377; / UPI)
                </strong>
                <span className="demo-badge">Proposed Method &bull; Pending Integration</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--slate-600)', maxWidth: 720 }}>
                Intended payment workflow for Indian clients and freelancers via Paytm UPI, Paytm Wallet, NetBanking, and RuPay/Cards. Live merchant settlement is disabled in this demonstration build.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowPaytmPreview(true)}
            >
              Preview Paytm Workflow
              <ArrowRight size={15} />
            </button>
          </div>

          <div className="grid-3" style={{ gap: 12 }}>
            <div className="card" style={{ padding: 14, background: 'rgba(255,255,255,0.85)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', color: '#002970' }}>
                <Smartphone size={16} color="#00BAF2" />
                1. Paytm UPI &amp; QR Intent
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                Client initiates an INR milestone or package intent using Paytm UPI / QR (demonstration only).
              </p>
            </div>
            <div className="card" style={{ padding: 14, background: 'rgba(255,255,255,0.85)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', color: '#002970' }}>
                <Wallet size={16} color="#00BAF2" />
                2. Milestone Hold Preview
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                Platform tracks gross INR amount, 10% service fee, and 90% freelancer share in the ledger.
              </p>
            </div>
            <div className="card" style={{ padding: 14, background: 'rgba(255,255,255,0.85)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.88rem', color: '#002970' }}>
                <CheckCircle2 size={16} color="var(--teal)" />
                3. Approval &amp; Invoice Record
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: 'var(--slate-600)' }}>
                Upon deliverable approval, Freelancer Hub generates a downloadable invoice summary.
              </p>
            </div>
          </div>
        </div>

        <div className="grid-4" style={{ marginBottom: 26 }}>
          <div className="card stat-card">
            <div className="stat-icon"><Receipt size={20} /></div>
            <div>
              <div className="stat-value mono">{summary?.totalTransactions || 0}</div>
              <div className="stat-label">Invoices &amp; Intents</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon"><DollarSign size={20} /></div>
            <div>
              <div className="stat-value mono">{formatCurrency(summary?.totalGross || 0)}</div>
              <div className="stat-label">Gross Volume</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon"><CreditCard size={20} /></div>
            <div>
              <div className="stat-value mono">{formatCurrency(summary?.totalFees || 0)}</div>
              <div className="stat-label">Platform Fees ({summary?.platformFeePercent || 10}%)</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon" style={{ background: 'var(--teal-soft)', color: 'var(--teal)' }}>
              <ShieldCheck size={20} />
            </div>
            <div>
              <div className="stat-value mono">{formatCurrency(summary?.totalNet || 0)}</div>
              <div className="stat-label">Net Freelancer Share</div>
            </div>
          </div>
        </div>

        {transactions.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No payment intents or invoices yet"
            description="When clients and freelancers create milestone or service records, their INR invoice ledger appears here."
          />
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Description</th>
                    <th>Client / Freelancer</th>
                    <th>Gross</th>
                    <th>Fee (10%)</th>
                    <th>Net</th>
                    <th>Gateway Mode</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx._id}>
                      <td className="mono" style={{ fontWeight: 700 }}>{tx.invoiceNumber}</td>
                      <td>{tx.description}</td>
                      <td>
                        <div style={{ fontSize: '0.82rem' }}>
                          {tx.clientId?.name} &rarr; {tx.freelancerId?.name}
                        </div>
                      </td>
                      <td className="mono">{formatCurrency(tx.grossAmount)}</td>
                      <td className="mono">{formatCurrency(tx.platformFeeAmount)}</td>
                      <td className="mono" style={{ fontWeight: 700 }}>{formatCurrency(tx.netFreelancerAmount)}</td>
                      <td>
                        <span className="badge badge-warning">Paytm Pending Demo</span>
                      </td>
                      <td>{formatDate(tx.createdAt)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setSelectedInvoice(tx)}
                        >
                          View Invoice
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {selectedInvoice && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>Invoice {selectedInvoice.invoiceNumber}</h3>
                <span className="badge badge-warning">Paytm Demo</span>
              </div>
              <div style={{ display: 'grid', gap: 8, fontSize: '0.9rem', marginBottom: 18 }}>
                <div><strong>Platform:</strong> Freelancer Hub (INR &#8377;)</div>
                <div><strong>Description:</strong> {selectedInvoice.description}</div>
                <div><strong>Client:</strong> {selectedInvoice.clientId?.companyName || selectedInvoice.clientId?.name}</div>
                <div><strong>Freelancer:</strong> {selectedInvoice.freelancerId?.name}</div>
                <div><strong>Gross Amount:</strong> <span className="mono">{formatCurrency(selectedInvoice.grossAmount)}</span></div>
                <div><strong>Platform Fee ({selectedInvoice.platformFeePercent}%):</strong> <span className="mono">{formatCurrency(selectedInvoice.platformFeeAmount)}</span></div>
                <div><strong>Net Freelancer Share:</strong> <span className="mono">{formatCurrency(selectedInvoice.netFreelancerAmount)}</span></div>
                <div><strong>Proposed Method:</strong> Paytm Business / UPI (Pending Integration)</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setSelectedInvoice(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {showPaytmPreview && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: 8,
                      background: '#002970',
                      color: '#FFFFFF',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                    }}
                  >
                    Pay<span style={{ color: '#00BAF2' }}>tm</span>
                  </span>
                  <h3 style={{ margin: 0 }}>Proposed Paytm Checkout Preview</h3>
                </div>
                <span className="demo-badge">Not Active</span>
              </div>
              <p style={{ fontSize: '0.88rem', color: 'var(--slate-600)', lineHeight: 1.6 }}>
                This interface demonstrates how Paytm Business (UPI, Wallet, NetBanking) will integrate into Freelancer Hub in a future release. No card, UPI ID, or bank details are collected here.
              </p>
              <div style={{ display: 'grid', gap: 10, margin: '14px 0 18px' }}>
                <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--slate-50)' }}>
                  <strong style={{ fontSize: '0.88rem' }}>Paytm UPI / QR Code</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>Pending Merchant MID &amp; Checksum Integration</div>
                </div>
                <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--slate-50)' }}>
                  <strong style={{ fontSize: '0.88rem' }}>Paytm Wallet &amp; Postpaid</strong>
                  <div style={{ fontSize: '0.8rem', color: 'var(--slate-500)' }}>Pending Gateway Activation</div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setShowPaytmPreview(false);
                    showToast('Paytm preview closed. No transaction was initiated.', 'info');
                  }}
                >
                  Close Preview
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
