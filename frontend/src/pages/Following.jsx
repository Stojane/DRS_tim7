import Empty from '../components/Empty'
import Page from '../components/Page'

// Lokacije koje korisnik prati i za koje dobija obaveštenja o novim ulovima.
export default function Following() {
  return (
    <Page title="Praćene lokacije">
      <Empty text="Stranica je u izradi." />
    </Page>
  )
}
