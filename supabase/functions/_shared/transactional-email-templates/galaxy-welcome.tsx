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
    <Preview>Welcome to DTT Space Galaxy, pilot. Here is how the galaxy works.</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={brand}>DTT</Heading>
        <Heading style={h1}>Welcome to DTT Space Galaxy, pilot</Heading>
        <Text style={text}>
          You are cleared for take-off. Your account now lets you fly as often as you like. Here is how the galaxy works.
        </Text>
        <Text style={thanks}>
          Thank you for helping your country's space station grow. Every pilot who joins makes it bigger. Keep flying while
          your profile is reviewed.
        </Text>

        <Step title="EVERY COUNTRY HAS ITS OWN SPACE STATION">
          Each country floats in the pink galaxy as its own station, with its own billboards for that country's creators and stores.
          You fly for your home country, and your flights count toward its record.
        </Step>
        <Step title="TRAVEL TO ANY STATION">
          Any fan can dock at any country's station to see that country's creators and open its news feed.
          Pick a station in the lobby, choose a mode and press FIND MATCH.
        </Step>
        <Step title="FLY SMART">
          When an enemy starts locking on, your screen blinks red. When the missile launches, the alarm sounds and your mirror follows it.
          Spin, flip or stop at the right moment to throw it off. Two missile hits and a craft is gone.
        </Step>
        <Step title="WATCH THE COUNTDOWN ON NEW YEAR'S">
          The New Year countdown floats above the pink DTT globe inside the game. Fly out to it on New Year's Eve and watch it reach
          zero at midnight, New York time.
        </Step>
        <Step title="FUTURE UPDATES">
          DTT Space Galaxy is a free preview that keeps growing: real pilots flying against each other, more country stations and
          more ways to play are on the way. There are no prizes and nothing to buy.
        </Step>
        <Step title="SUGGESTION BOX">
          Creators and fans shape this game. Open the suggestion box on the game page and tell us what you want next.
        </Step>

        <Button style={button} href={GAME}>FLY NOW</Button>
        <Hr style={rule} />
        <Text style={footer}>DTT, dropthatthing.com. You are getting this because you joined DTT and opened DTT Space Galaxy.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'Welcome to DTT Space Galaxy, pilot',
  displayName: 'DTT Space Galaxy welcome',
  previewData: {},
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 25px', maxWidth: '520px', margin: '0 auto' }
const brand = { color: '#e0447c', fontSize: '28px', letterSpacing: '4px', margin: '0 0 16px' }
const h1 = { color: '#111111', fontSize: '22px', margin: '0 0 12px' }
const text = { color: '#333333', fontSize: '14px', lineHeight: '22px', margin: '0' }
const thanks = { color: '#111111', fontSize: '14px', fontWeight: 'bold', lineHeight: '22px', margin: '14px 0 0' }
const step = { borderLeft: '3px solid #e0447c', padding: '2px 0 2px 14px', margin: '18px 0 0' }
const stepTitle = { color: '#e0447c', fontSize: '12px', fontWeight: 'bold', letterSpacing: '1.5px', margin: '0 0 4px' }
const button = {
  backgroundColor: '#e0447c', color: '#ffffff', fontSize: '14px', fontWeight: 'bold',
  padding: '12px 24px', borderRadius: '8px', textDecoration: 'none', display: 'inline-block',
  marginTop: '24px',
}
const rule = { borderColor: '#eeeeee', margin: '24px 0 0' }
const footer = { color: '#888888', fontSize: '11px', marginTop: '12px' }
