import { useSearchParams } from 'react-router'
import ListingTable from '../components/ListingTable.jsx'
import LoadState from '../components/LoadState.jsx'
import { PageHeader } from '../components/ui.jsx'
import { useLoad } from '../lib/useLoad.js'

// A simple list. Full filters, price comparison and nearby search are features 2.2 and 2.3.
export default function MarketplacePage() {
  const { data, error, retry } = useLoad('/marketplace')
  // Other pages link here with a search already filled in, such as /marketplace?q=brick.
  const [params] = useSearchParams()
  const search = params.get('q') ?? ''
  return (
    <>
      <PageHeader title="Marketplace" subtitle="Products and unit prices listed by BuildWise sellers." />
      {data ? (
        <ListingTable key={search} products={data} showSeller initialSearch={search} />
      ) : (
        <LoadState error={error} retry={retry} />
      )}
    </>
  )
}
