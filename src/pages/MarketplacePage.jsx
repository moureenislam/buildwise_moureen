import ListingTable from '../components/ListingTable.jsx'
import LoadState from '../components/LoadState.jsx'
import { PageHeader } from '../components/ui.jsx'
import { useLoad } from '../lib/useLoad.js'

// A simple list. Full filters, price comparison and nearby search are features 2.2 and 2.3.
export default function MarketplacePage() {
  const { data, error, retry } = useLoad('/marketplace')
  return (
    <>
      <PageHeader title="Marketplace" subtitle="Products and unit prices listed by BuildWise sellers." />
      {data ? <ListingTable products={data} showSeller /> : <LoadState error={error} retry={retry} />}
    </>
  )
}
