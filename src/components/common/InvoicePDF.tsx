import {
  Document,
  Page,
  Text,
  View,
  Image,
  StyleSheet,
  PDFDownloadLink,
} from '@react-pdf/renderer'
import { FileDown } from 'lucide-react'
import type { Tenant } from '@/types'
import type { SaleWithDetails } from '@/services/salesService'
import { formatCurrency, formatDate } from '@/lib/utils'

// ─── PDF STYLES ──────────────────────────────────────────────────────────────

const ACCENT = '#222222'
const LIGHT = '#666666'
const LIGHTER = '#999999'
const BORDER = '#E5E5E5'
const BG_HEADER = '#F5F5F5'

const s = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 9,
    fontFamily: 'Helvetica',
    color: '#222',
  },

  // ── Header ──
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  logoBlock: {
    flexDirection: 'column',
    maxWidth: '50%',
  },
  logo: {
    width: 120,
    maxHeight: 60,
    objectFit: 'contain',
    marginBottom: 8,
  },
  companyName: {
    fontSize: 16,
    fontFamily: 'Helvetica-Bold',
    color: ACCENT,
    marginBottom: 4,
  },
  companyDetail: {
    fontSize: 8,
    color: LIGHT,
    lineHeight: 1.5,
  },
  invoiceTitleBlock: {
    alignItems: 'flex-end',
  },
  invoiceTitle: {
    fontSize: 24,
    fontFamily: 'Helvetica-Bold',
    color: ACCENT,
    letterSpacing: 2,
  },
  invoiceMeta: {
    fontSize: 9,
    color: LIGHT,
    marginTop: 3,
    textAlign: 'right',
  },
  statusBadge: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    alignSelf: 'flex-end',
  },

  // ── Accent line ──
  accentLine: {
    height: 2,
    backgroundColor: ACCENT,
    marginBottom: 20,
  },

  // ── Bill To / Invoice Details ──
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  infoBlock: {
    width: '48%',
  },
  infoLabel: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    color: LIGHTER,
    marginBottom: 6,
  },
  infoText: {
    fontSize: 9,
    color: ACCENT,
    lineHeight: 1.6,
  },
  infoTextLight: {
    fontSize: 8,
    color: LIGHT,
    lineHeight: 1.6,
  },

  // ── Items table ──
  table: {
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: BG_HEADER,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: BORDER,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderColor: BORDER,
  },
  tableRowAlt: {
    flexDirection: 'row',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderColor: BORDER,
    backgroundColor: '#FAFAFA',
  },
  colNum: { width: '5%' },
  colProduct: { width: '32%' },
  colSku: { width: '15%' },
  colQty: { width: '8%', textAlign: 'right' },
  colPrice: { width: '15%', textAlign: 'right' },
  colDiscount: { width: '10%', textAlign: 'right' },
  colTotal: { width: '15%', textAlign: 'right' },
  thText: {
    fontSize: 7,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
    color: LIGHT,
  },
  tdText: {
    fontSize: 8.5,
    color: ACCENT,
  },
  tdTextLight: {
    fontSize: 8,
    color: LIGHT,
  },
  tdTextBold: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: ACCENT,
  },

  // ── Summary block ──
  summaryContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: 20,
  },
  summaryBlock: {
    width: 220,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  summaryLabel: {
    fontSize: 9,
    color: LIGHT,
  },
  summaryValue: {
    fontSize: 9,
    color: ACCENT,
  },
  summaryDivider: {
    borderTopWidth: 1,
    borderColor: BORDER,
    marginVertical: 4,
  },
  summaryTotalLabel: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: ACCENT,
  },
  summaryTotalValue: {
    fontSize: 12,
    fontFamily: 'Helvetica-Bold',
    color: ACCENT,
  },

  // ── Payments ──
  paymentsSection: {
    marginBottom: 24,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },

  // ── Footer ──
  footer: {
    marginTop: 'auto',
    paddingTop: 16,
    borderTopWidth: 0.5,
    borderColor: BORDER,
    textAlign: 'center',
  },
  footerText: {
    fontSize: 8,
    color: LIGHTER,
    lineHeight: 1.6,
  },
})

// ─── STATUS COLORS ───────────────────────────────────────────────────────────

const statusStyles: Record<string, { bg: string; color: string }> = {
  completed: { bg: '#DCFCE7', color: '#166534' },
  refunded: { bg: '#DBEAFE', color: '#1E40AF' },
  partially_refunded: { bg: '#FEF3C7', color: '#92400E' },
  voided: { bg: '#FEE2E2', color: '#991B1B' },
}

// ─── PDF DOCUMENT ────────────────────────────────────────────────────────────

interface InvoicePDFProps {
  sale: SaleWithDetails
  tenant: Tenant
}

function InvoicePDFDocument({ sale, tenant }: InvoicePDFProps) {
  const settings = tenant.settings ?? {}
  const statusStyle = statusStyles[sale.status] ?? { bg: '#F3F4F6', color: '#374151' }
  const taxLabel = settings.tax_label || 'Tax'

  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* ── Header Row ────────────────────────────────────────────── */}
        <View style={s.headerRow}>
          <View style={s.logoBlock}>
            {tenant.logo_url && (
              <Image src={tenant.logo_url} style={s.logo} />
            )}
            <Text style={s.companyName}>{tenant.name}</Text>
            {settings.address && (
              <Text style={s.companyDetail}>{settings.address}</Text>
            )}
            {settings.phone && (
              <Text style={s.companyDetail}>Tel: {settings.phone}</Text>
            )}
            {settings.email && (
              <Text style={s.companyDetail}>{settings.email}</Text>
            )}
            {settings.tax_id && (
              <Text style={s.companyDetail}>
                {taxLabel} Reg: {settings.tax_id}
              </Text>
            )}
          </View>

          <View style={s.invoiceTitleBlock}>
            <Text style={s.invoiceTitle}>INVOICE</Text>
            <Text style={s.invoiceMeta}>{sale.invoice_number}</Text>
            <Text style={s.invoiceMeta}>{formatDate(sale.created_at, 'dd MMMM yyyy')}</Text>
            <View
              style={{
                ...s.statusBadge,
                backgroundColor: statusStyle.bg,
                color: statusStyle.color,
              }}
            >
              <Text style={{ fontSize: 8, fontFamily: 'Helvetica-Bold', color: statusStyle.color }}>
                {sale.status.replace('_', ' ').toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Accent Line ───────────────────────────────────────────── */}
        <View style={s.accentLine} />

        {/* ── Bill To / Invoice Details ──────────────────────────────── */}
        <View style={s.infoRow}>
          <View style={s.infoBlock}>
            <Text style={s.infoLabel}>Bill To</Text>
            {sale.customers ? (
              <>
                <Text style={s.infoText}>{sale.customers.name}</Text>
                {sale.customers.email && (
                  <Text style={s.infoTextLight}>{sale.customers.email}</Text>
                )}
              </>
            ) : (
              <Text style={s.infoTextLight}>Walk-in Customer</Text>
            )}
          </View>
          <View style={s.infoBlock}>
            <Text style={s.infoLabel}>Invoice Details</Text>
            <Text style={s.infoText}>Invoice: {sale.invoice_number}</Text>
            <Text style={s.infoTextLight}>Date: {formatDate(sale.created_at, 'dd/MM/yyyy HH:mm')}</Text>
            <Text style={s.infoTextLight}>Cashier: {sale.profiles?.full_name ?? '—'}</Text>
          </View>
        </View>

        {/* ── Items Table ───────────────────────────────────────────── */}
        <View style={s.table}>
          {/* Header */}
          <View style={s.tableHeader}>
            <View style={s.colNum}><Text style={s.thText}>#</Text></View>
            <View style={s.colProduct}><Text style={s.thText}>Product</Text></View>
            <View style={s.colSku}><Text style={s.thText}>SKU</Text></View>
            <View style={s.colQty}><Text style={{ ...s.thText, textAlign: 'right' }}>Qty</Text></View>
            <View style={s.colPrice}><Text style={{ ...s.thText, textAlign: 'right' }}>Unit Price</Text></View>
            <View style={s.colDiscount}><Text style={{ ...s.thText, textAlign: 'right' }}>Disc.</Text></View>
            <View style={s.colTotal}><Text style={{ ...s.thText, textAlign: 'right' }}>Total</Text></View>
          </View>

          {/* Body */}
          {sale.sale_items.map((item, i) => (
            <View key={i} style={i % 2 === 0 ? s.tableRow : s.tableRowAlt}>
              <View style={s.colNum}><Text style={s.tdTextLight}>{i + 1}</Text></View>
              <View style={s.colProduct}>
                <Text style={s.tdText}>{item.product_variants?.products?.name ?? '—'}</Text>
              </View>
              <View style={s.colSku}>
                <Text style={s.tdTextLight}>{item.product_variants?.sku ?? '—'}</Text>
              </View>
              <View style={s.colQty}>
                <Text style={{ ...s.tdText, textAlign: 'right' }}>{item.quantity}</Text>
              </View>
              <View style={s.colPrice}>
                <Text style={{ ...s.tdText, textAlign: 'right' }}>{formatCurrency(item.unit_price)}</Text>
              </View>
              <View style={s.colDiscount}>
                <Text style={{ ...s.tdTextLight, textAlign: 'right' }}>
                  {item.discount > 0 ? formatCurrency(item.discount) : '—'}
                </Text>
              </View>
              <View style={s.colTotal}>
                <Text style={{ ...s.tdTextBold, textAlign: 'right' }}>{formatCurrency(item.line_total)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Summary ───────────────────────────────────────────────── */}
        <View style={s.summaryContainer}>
          <View style={s.summaryBlock}>
            <View style={s.summaryRow}>
              <Text style={s.summaryLabel}>Subtotal</Text>
              <Text style={s.summaryValue}>{formatCurrency(sale.subtotal)}</Text>
            </View>
            {sale.discount_amount > 0 && (
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Discount</Text>
                <Text style={{ ...s.summaryValue, color: '#DC2626' }}>
                  -{formatCurrency(sale.discount_amount)}
                </Text>
              </View>
            )}
            {sale.tax_amount > 0 && (
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>
                  {taxLabel} {settings.tax_rate ? `(${settings.tax_rate}%)` : ''}
                </Text>
                <Text style={s.summaryValue}>{formatCurrency(sale.tax_amount)}</Text>
              </View>
            )}
            <View style={s.summaryDivider} />
            <View style={s.summaryRow}>
              <Text style={s.summaryTotalLabel}>Total</Text>
              <Text style={s.summaryTotalValue}>{formatCurrency(sale.total)}</Text>
            </View>
          </View>
        </View>

        {/* ── Payments ──────────────────────────────────────────────── */}
        <View style={s.paymentsSection}>
          <Text style={s.infoLabel}>Payment Details</Text>
          {sale.sale_payments.map((p, i) => (
            <View key={i} style={s.paymentRow}>
              <Text style={s.infoTextLight}>
                {p.method.replace('_', ' ').toUpperCase()}
                {p.reference ? ` (${p.reference})` : ''}
              </Text>
              <Text style={s.infoText}>{formatCurrency(p.amount)}</Text>
            </View>
          ))}
        </View>

        {/* ── Footer ────────────────────────────────────────────────── */}
        <View style={s.footer}>
          {settings.receipt_footer ? (
            <Text style={s.footerText}>{settings.receipt_footer}</Text>
          ) : (
            <Text style={s.footerText}>Thank you for your business</Text>
          )}
          {settings.tax_id && (
            <Text style={s.footerText}>
              {taxLabel} Registration: {settings.tax_id}
            </Text>
          )}
        </View>
      </Page>
    </Document>
  )
}

// ─── DOWNLOAD BUTTON WRAPPER ─────────────────────────────────────────────────

interface InvoiceDownloadButtonProps {
  sale: SaleWithDetails
  tenant: Tenant
  className?: string
}

export function InvoiceDownloadButton({ sale, tenant, className }: InvoiceDownloadButtonProps) {
  return (
    <PDFDownloadLink
      document={<InvoicePDFDocument sale={sale} tenant={tenant} />}
      fileName={`${sale.invoice_number}.pdf`}
      className={
        className ??
        'flex items-center gap-2 px-4 py-2 bg-structural text-white font-mono text-xs uppercase tracking-wider hover:bg-gray-800 transition-colors'
      }
    >
      {({ loading }) =>
        loading ? (
          <span className="font-mono text-xs">Preparing PDF...</span>
        ) : (
          <>
            <FileDown className="w-4 h-4" />
            <span>Download Invoice</span>
          </>
        )
      }
    </PDFDownloadLink>
  )
}

export { InvoicePDFDocument }
