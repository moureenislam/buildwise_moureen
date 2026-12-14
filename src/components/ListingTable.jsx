import { useState } from 'react'
import { MessageSquare } from 'lucide-react'
import { Link } from 'react-router'
import { CATEGORY_STYLES } from '../data/options.js'
import { formatBDT } from '../lib/numbers.js'
import { stockText } from '../lib/records.js'
import { useStore } from '../store.jsx'
import { FilterSelect, SearchInput } from './fields.jsx'
import MessageDialog from './MessageDialog.jsx'
import { Badge, Button, Card, IconBox, PAGE_SIZE, Pagination, TableHead } from './ui.jsx'

const ALL = 'All categories'

/** Marketplace products as buyers see them, with a message button for project managers. */
export default function ListingTable({ products, showSeller, initialSearch = '' }) {
  const { account } = useStore()
  const [search, setSearch] = useState(initialSearch)
  const [category, setCategory] = useState(ALL)
  const [page, setPage] = useState(1)
  const [asking, setAsking] = useState(null)
  const isManager = account.role === 'project_manager'

  const query = search.trim().toLowerCase()
  const filtered = products.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      `${p.name} ${p.brand} ${p.seller.name}`.toLowerCase().includes(query),
  )
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const columns = ['Product', 'Brand', showSeller && 'Seller', 'Unit price', 'Stock', isManager && 'Actions'].filter(Boolean)
  const cell = 'px-6 py-4'
  const withPageReset = (set) => (value) => {
    set(value)
    setPage(1)
  }

  return (
    <Card>
      <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,22rem)_auto] sm:justify-between sm:px-6">
        <SearchInput
          label="Search products"
          placeholder={showSeller ? 'Search by product, brand or seller' : 'Search by product or brand'}
          value={search}
          onChange={withPageReset(setSearch)}
        />
        <FilterSelect
          label="Category"
          value={category}
          options={[ALL, ...new Set(products.map((p) => p.category).sort())]}
          onChange={withPageReset(setCategory)}
        />
      </div>
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <TableHead columns={columns} />
          <tbody>
            {visible.map((product) => {
              const { Icon, tone } = CATEGORY_STYLES[product.category]
              return (
                <tr key={product.id} className="border-b border-line">
                  <td className={cell}>
                    <div className="flex items-center gap-4">
                      <IconBox icon={Icon} tone={tone} />
                      <div>
                        <p className="text-[15px] font-semibold">{product.name}</p>
                        <p className="text-[13px] text-muted">{product.category}</p>
                      </div>
                    </div>
                  </td>
                  <td className={cell}>{product.brand}</td>
                  {showSeller && (
                    <td className={cell}>
                      <Link to={`/sellers/${product.seller.id}`} className="font-medium text-action hover:underline">
                        {product.seller.name}
                      </Link>
                      <p className="text-[13px] text-muted">{product.seller.area}</p>
                    </td>
                  )}
                  <td className={`${cell} whitespace-nowrap`}>
                    <span className="text-[15px] font-semibold">{formatBDT(product.price)}</span>{' '}
                    <span className="text-[13px] text-muted">/ {product.unit.toLowerCase()}</span>
                  </td>
                  <td className={`${cell} whitespace-nowrap`}>
                    <Badge status={product.stock} />
                    <p className="mt-1 text-[13px] text-muted">{stockText(product)}</p>
                  </td>
                  {isManager && (
                    <td className={`${cell} text-right`}>
                      <Button variant="secondary" icon={MessageSquare} onClick={() => setAsking(product)}>
                        Message seller
                        <span className="sr-only"> about {product.name}</span>
                      </Button>
                    </td>
                  )}
                </tr>
              )
            })}
            {!visible.length && (
              <tr className="border-b border-line">
                <td colSpan={columns.length} className="px-6 py-10 text-center text-muted">
                  {products.length ? 'No products match your search.' : 'No products are listed yet.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} total={filtered.length} noun="products" onChange={setPage} />
      <MessageDialog
        target={asking && { productId: asking.id }}
        name={asking?.seller.name}
        about={`About ${asking?.name}.`}
        onClose={() => setAsking(null)}
      />
    </Card>
  )
}
