import { useState } from 'react'
import { MapPin, MessageSquare, Pencil, Send } from 'lucide-react'
import LoadState from '../components/LoadState.jsx'
import MessageDialog from '../components/MessageDialog.jsx'
import { Button, Card, PageHeader, Pill } from '../components/ui.jsx'
import { formatDate } from '../lib/dates.js'
import { formatNumber } from '../lib/numbers.js'
import { offerStatus } from '../lib/offers.js'
import { useLoad } from '../lib/useLoad.js'

// Publishing, filtering and closing requirements is feature 1.3. Sending offers is feature 3.4.
export default function RequirementsPage() {
  const { data, error, retry } = useLoad('/requirements')
  const [replying, setReplying] = useState(null)

  return (
    <>
      <PageHeader
        title="Open requirements"
        subtitle="Materials that project managers need and you can supply. Send a price offer or ask a question."
        actions={
          <Button variant="secondary" to="/orders">
            Your Orders & Offers
          </Button>
        }
      />
      {!data && <LoadState error={error} retry={retry} />}
      {data && !data.length && (
        <Card className="px-6 py-16 text-center text-muted">There are no open requirements for you right now.</Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {data?.map((requirement) => (
          <Card key={requirement.id} className="flex flex-col p-6">
            <h2 className="text-lg font-semibold break-words">{requirement.title}</h2>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              <span>{requirement.manager}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} aria-hidden="true" /> {requirement.area}
              </span>
              <span>Published {formatDate(requirement.publishedAt)}</span>
            </p>
            {requirement.description && <p className="mt-3 text-sm break-words">{requirement.description}</p>}
            <ul className="mt-4 mb-5 divide-y divide-line rounded-lg border border-line text-sm">
              {requirement.items.map((item, index) => (
                <li key={index} className="flex justify-between gap-4 px-4 py-2.5">
                  <span className="min-w-0 break-words">{item.name}</span>
                  <span className="font-medium whitespace-nowrap">
                    {formatNumber(item.quantity)} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center gap-3">
              {requirement.myOffer && ['pending', 'countered'].includes(requirement.myOffer.status) ? (
                <Button icon={Pencil} to={`/requirements/${requirement.id}/offer`}>
                  Revise Offer
                  <span className="sr-only"> for {requirement.title}</span>
                </Button>
              ) : (
                <Button icon={Send} to={`/requirements/${requirement.id}/offer`}>
                  {requirement.myOffer && requirement.myOffer.status !== 'accepted' ? 'Send New Offer' : 'Send Offer'}
                  <span className="sr-only"> for {requirement.title}</span>
                </Button>
              )}
              <Button variant="secondary" icon={MessageSquare} onClick={() => setReplying(requirement)}>
                Message manager
                <span className="sr-only"> about {requirement.title}</span>
              </Button>
              {requirement.myOffer && (
                <span className="text-sm">
                  Your offer: <Pill {...offerStatus(requirement.myOffer, 'seller')} />
                </span>
              )}
            </div>
          </Card>
        ))}
      </div>
      <MessageDialog
        target={replying && { requirementId: replying.id }}
        name={replying?.manager}
        about={`About ${replying?.title}.`}
        onClose={() => setReplying(null)}
      />
    </>
  )
}
