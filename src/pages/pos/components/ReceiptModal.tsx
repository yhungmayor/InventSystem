import { Document, Page, Text, View, StyleSheet, PDFDownloadLink } from '@react-pdf/renderer'
import { Printer, Download, ShoppingBag } from 'lucide-react'
import { Modal } from '../../../components/common/Modal'
import { formatDate, formatCurrency } from '../../../lib/utils'

export interface ReceiptData {
  invoiceNumber: string
  createdAt: string
  customerName?: string
  cashierName: string
  items: {
    productName: string
    variantSku: string
    quantity: number
    unitPrice: number
    discount: number
    lineTotal: number
  }[]
  subtotal: number
  discountAmount: number
  taxAmount: number
  total: number
  payments: { method: string; amount: number }[]
  change: number
}

const pdfStyles = StyleSheet.create({
  page: { padding: 24, fontFamily: 'Courier', fontSize: 9 },
  header: { marginBottom: 12, borderBottom: '1pt solid #111', paddingBottom: 8 },
  title: { fontSize: 14, fontWeight: 'bold', marginBottom: 2 },
  subtitle: { fontSize: 8, color: '#555' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  label: { color: '#555' },
  bold: { fontWeight: 'bold' },
  divider: { borderTop: '1pt dashed #999', marginVertical: 6 },
  total: { fontSize: 11, fontWeight: 'bold' },
})

function ReceiptPDF({ data }: { data: ReceiptData }) {
  return (
    <Document>
      <Page size={[226, 841]} style={pdfStyles.page}>
        <View style={pdfStyles.header}>
          <Text style={pdfStyles.title}>RECEIPT</Text>
          <Text style={pdfStyles.subtitle}>{data.invoiceNumber}</Text>
          <Text style={pdfStyles.subtitle}>{formatDate(data.createdAt)}</Text>
          {data.customerName && (
            <Text style={pdfStyles.subtitle}>Customer: {data.customerName}</Text>
          )}
          <Text style={pdfStyles.subtitle}>Cashier: {data.cashierName}</Text>
        </View>

        {data.items.map((item, i) => (
          <View key={i} style={{ marginBottom: 4 }}>
            <Text style={pdfStyles.bold}>{item.productName}</Text>
            <View style={pdfStyles.row}>
              <Text style={pdfStyles.label}>{item.variantSku} × {item.quantity}</Text>
              <Text>{formatCurrency(item.lineTotal)}</Text>
            </View>
            {item.discount > 0 && (
              <View style={pdfStyles.row}>
                <Text style={pdfStyles.label}>  Discount</Text>
                <Text>-{formatCurrency(item.discount)}</Text>
              </View>
            )}
          </View>
        ))}

        <View style={pdfStyles.divider} />
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.label}>Subtotal</Text>
          <Text>{formatCurrency(data.subtotal)}</Text>
        </View>
        {data.discountAmount > 0 && (
          <View style={pdfStyles.row}>
            <Text style={pdfStyles.label}>Discount</Text>
            <Text>-{formatCurrency(data.discountAmount)}</Text>
          </View>
        )}
        {data.taxAmount > 0 && (
          <View style={pdfStyles.row}>
            <Text style={pdfStyles.label}>Tax</Text>
            <Text>{formatCurrency(data.taxAmount)}</Text>
          </View>
        )}
        <View style={pdfStyles.divider} />
        <View style={pdfStyles.row}>
          <Text style={pdfStyles.total}>TOTAL</Text>
          <Text style={pdfStyles.total}>{formatCurrency(data.total)}</Text>
        </View>

        <View style={pdfStyles.divider} />
        {data.payments.map((p, i) => (
          <View key={i} style={pdfStyles.row}>
            <Text style={pdfStyles.label}>{p.method.replace('_', ' ').toUpperCase()}</Text>
            <Text>{formatCurrency(p.amount)}</Text>
          </View>
        ))}
        {data.change > 0 && (
          <View style={pdfStyles.row}>
            <Text style={pdfStyles.label}>Change</Text>
            <Text>{formatCurrency(data.change)}</Text>
          </View>
        )}

        <View style={pdfStyles.divider} />
        <Text style={{ textAlign: 'center', color: '#555', marginTop: 8 }}>
          Thank you for your purchase!
        </Text>
      </Page>
    </Document>
  )
}

interface ReceiptModalProps {
  isOpen: boolean
  data: ReceiptData | null
  onNewSale: () => void
  onClose: () => void
}

export function ReceiptModal({ isOpen, data, onNewSale, onClose }: ReceiptModalProps) {
  if (!data) return null

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Sale Complete">
      <div className="text-center py-4">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <ShoppingBag className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="font-mono font-bold text-lg text-[#111]">{data.invoiceNumber}</h3>
        <p className="font-mono text-2xl font-bold text-[#FF5500] my-2">{formatCurrency(data.total)}</p>
        {data.change > 0 && (
          <p className="font-mono text-sm text-blue-600 font-bold">
            Change: {formatCurrency(data.change)}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 mt-4">
        <button
          onClick={() => window.print()}
          className="flex items-center justify-center gap-2 w-full py-3 border-2 border-[#111]
                     font-mono font-bold uppercase hover:bg-[#111] hover:text-white transition-colors"
        >
          <Printer className="w-4 h-4" />
          Print Receipt
        </button>

        <PDFDownloadLink
          document={<ReceiptPDF data={data} />}
          fileName={`${data.invoiceNumber}.pdf`}
          className="flex items-center justify-center gap-2 w-full py-3 border-2 border-[#FF5500]
                     text-[#FF5500] font-mono font-bold uppercase hover:bg-[#FF5500] hover:text-white
                     transition-colors"
        >
          {({ loading }) => loading ? 'Preparing PDF...' : (
            <>
              <Download className="w-4 h-4" />
              Download PDF
            </>
          )}
        </PDFDownloadLink>

        <button
          onClick={onNewSale}
          className="flex items-center justify-center gap-2 w-full py-3 bg-[#111] text-white
                     border-2 border-[#111] font-mono font-bold uppercase
                     hover:bg-[#FF5500] hover:border-[#FF5500] transition-colors"
        >
          New Sale
        </button>
      </div>
    </Modal>
  )
}
