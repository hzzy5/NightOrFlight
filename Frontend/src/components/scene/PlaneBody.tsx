import { PLANES } from './planes'

/** Picture, lamps and contrails; `next` is the model of the following pass. */
export function PlaneBody({ next }: { next: number }) {
  return (
    <>
      <span className="plane-trail plane-trail--one" />
      <span className="plane-trail plane-trail--two" />
      {/* Fetches the next model early, so that it is there when the pass begins */}
      <i className={`plane-next plane--${PLANES[next % PLANES.length]}`} />
      <div className="plane-body">
        <i className="plane-light plane-light--beacon" />
        <i className="plane-light plane-light--strobe" />
      </div>
    </>
  )
}
