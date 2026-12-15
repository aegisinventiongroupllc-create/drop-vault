import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const GAME = 'https://dropthatthing.com/galaxy'

const Step = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Section style={step}>
    <Text style={stepTitle}>{title}</Text>
    <Text style={text}>{children}</Text>
  </Section>
)

const Email = () => (
  <Html lang="en" dir="ltr">
    <Head />
    <Preview>You're in, pilot. Your country's space station just got bigger.</Preview>
    <Body style={main}>
      <Container style={container}>
        {/* Same title card as every DTT page: white lettering, last words in pink, on the dark pink galaxy. */}
        <Section style={hero}>
          <Text style={kicker}>YOU'RE CLEARED FOR TAKE-OFF</Text>
          <Heading style={title}>DTT<br /><span style={pink}>SPACE GALAXY</span></Heading>
          <Text style={heroLine}>Welcome aboard, pilot. The galaxy is yours.</Text>
        </Section>

        <Section style={thanksCard}>
          <Text style={thanksTitle}>THANK YOU FOR GROWING YOUR STATION</Text>
          <Text style={text}>
            Every pilot who joins makes their country's space station bigger, and you just made yours bigger. Keep flying
            while your profile is reviewed. Your account lets you fly as often as you like.
          </Text>
        </Section>

        <Step title="FLY FOR YOUR COUNTRY">
          Every country floats in the pink galaxy as its own space station, with its own billboards for that country's creators
          and stores. Every flight you take counts toward your country's record.
        </Step>
        <Step title="DOCK ANYWHERE IN THE GALAXY">
          Fly to any country's station to see its creators and open its Twerk Feed. Pick a station in the lobby, choose a
          game and press FIND MATCH.
        </Step>
        <Step title="FOUR WAYS TO FIGHT">
          Team Dogfight, Capture the Beacon, Orbital Hardpoint, and Creators vs Fans: 10 against 10, one life each.
        </Step>
        <Step title="OUTFLY THE MISSILE">
          Your screen blinks red when an enemy locks on. Spin, flip or dive into a HEALTH AND AMMO HUB at the right moment and
          watch the missile explode behind you. Blow up an asteroid to shake a chaser and grab the perk hidden inside.
        </Step>
        <Step title="RANK UP">
          Every kill and every win earns experience. Climb the ranks, top the scoreboard and put your country first.
        </Step>
        <Step title="NEW YEAR'S IN SPACE">
          The New Year countdown floats above the pink DTT globe inside the game. Fly out to it on New Year's Eve and watch it
          hit zero at midnight, New York time.
        </Step>
        <Step title="YOU SHAPE WHAT COMES NEXT">
          DTT Space Galaxy is a free preview that keeps growing, with no prizes and nothing to buy. Open the suggestion box on
          the game page and tell us what you want next.
        </Step>

        <Section style={{ textAlign: 'center' as const }}>
          <Button style={button} href={GAME}>FLY NOW</Button>
        </Section>
        <Hr style={rule} />
        <Text style={footer}>DTT, dropthatthing.com. You are getting this because you joined DTT and opened DTT Space Galaxy.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: "You're in, pilot. Welcome to DTT Space Galaxy",
  displayName: 'DTT Space Galaxy welcome',
  previewData: {},
} satisfies TemplateEntry

const PINK = '#ff0080'
const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '20px 16px', maxWidth: '520px', margin: '0 auto' }
const hero = {
  backgroundColor: '#12060d', backgroundImage: 'radial-gradient(circle at 50% 0%, #5a1238 0%, #12060d 70%)',
  border: `1px solid ${PINK}`, borderRadius: '18px', padding: '28px 20px', textAlign: 'center' as const,
}
const kicker = { color: '#f5c9dd', fontSize: '11px', fontWeight: 'bold', letterSpacing: '3px', margin: '0 0 10px' }
const title = { color: '#ffffff', fontSize: '30px', fontWeight: 'bold', letterSpacing: '3px', lineHeight: '36px', margin: '0' }
const pink = { color: PINK, whiteSpace: 'nowrap' as const }
const heroLine = { color: '#ffffff', fontSize: '14px', lineHeight: '22px', margin: '10px 0 0' }
const card = { backgroundColor: '#12060d', borderRadius: '16px', padding: '14px 16px', margin: '12px 0 0' }
const thanksCard = { ...card, border: `1px solid ${PINK}` }
const thanksTitle = { color: PINK, fontSize: '13px', fontWeight: 'bold', letterSpacing: '1.5px', margin: '0 0 6px' }
const step = { ...card, border: '1px solid #5a1238' }
const stepTitle = { color: PINK, fontSize: '12px', fontWeight: 'bold', letterSpacing: '1.5px', margin: '0 0 4px' }
const text = { color: '#f3e9ee', fontSize: '14px', lineHeight: '22px', margin: '0' }
const button = {
  backgroundColor: PINK, color: '#ffffff', fontSize: '15px', fontWeight: 'bold', letterSpacing: '2px',
  padding: '14px 36px', borderRadius: '999px', textDecoration: 'none', display: 'inline-block', marginTop: '22px',
}
const rule = { borderColor: '#eeeeee', margin: '24px 0 0' }
const footer = { color: '#888888', fontSize: '11px', marginTop: '12px' }
