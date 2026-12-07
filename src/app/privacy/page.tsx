import type { Metadata } from 'next'
import Link from 'next/link'
import DeleteAccount from './DeleteAccount'

// The privacy page. Written to be TRUE of the code as it actually is, not aspirational
// boilerplate: every cookie and storage key named here exists, and the delete button below
// runs a real delete. If the app ever gains analytics, an ad network, or a new server-side store,
// this page is wrong the same day and has to change with it. (2026-09-23: it had drifted — it said
// signing in uploads nothing, while /api/saves had been keeping the Shimmer save since 07-31. Fixed
// with the garden-cluster rows. Stores it now names: saves, friends, cluster_*, cluster_plots.)

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What ather.games stores, what it does not, and how to delete your account.',
}

const UPDATED = '7 December 2026'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="font-display text-2xl text-[#d4a843] mb-3">{title}</h2>
      <div className="space-y-3 text-text-dim leading-relaxed">{children}</div>
    </section>
  )
}

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#050508] px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/room" className="text-text-faint text-sm hover:text-text-dim transition-colors">
          &larr; back to ather.games
        </Link>

        <h1 className="font-display text-4xl text-text mt-6 mb-2">Privacy</h1>
        <p className="text-text-faint text-sm mb-12">Last updated {UPDATED}</p>

        <Section title="The short version">
          <p>
            ather.games is a small independent games site. There are no analytics, no advertising, no
            tracking pixels, and no third party cookies. Nothing about you is sold or shared. The only
            cookies here are the ones that keep you signed in, and you only get those if you choose to
            sign in.
          </p>
        </Section>

        <Section title="Playing without an account">
          <p>
            Every game runs without signing in. When you play anonymously, your progress is stored in
            your own browser and never reaches our server. That includes:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><code className="text-text">ather:save:shimmer</code> — your Shimmer save: your character, what you carry, and your progress</li>
            <li><code className="text-text">shimmer-voxel</code> (your browser&apos;s IndexedDB) — the blocks you have built and dug in your garden and out in the world, and what is in your chests</li>
            <li><code className="text-text">ather:mp:name</code>, <code className="text-text">ather:mp:party</code>, <code className="text-text">ather:mp:id</code> — your display name, party code, and a random id used so other players in your world can be told apart</li>
            <li>per game settings and high scores, such as <code className="text-text">manana.best</code> and <code className="text-text">nolmir.forge.v1</code></li>
          </ul>
          <p>
            Clearing your browser&apos;s site data for ather.games deletes all of it. We cannot recover it,
            because we never had it.
          </p>
        </Section>

        <Section title="Cookies">
          <p>These are the only cookies this site sets, and every one of them is necessary for something you asked for:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><code className="text-text">ather_session</code> — set when you sign in, so you stay signed in. Expires after 30 days. Cannot be read by scripts.</li>
            <li><code className="text-text">ather_oauth_state</code> and <code className="text-text">ather_oauth_next</code> — set for about ten minutes during sign in. One protects the login against request forgery, the other remembers which page to return you to.</li>
            <li><code className="text-text">ather_owner</code> — used only by the site owner to reach the map and sprite editors.</li>
          </ul>
          <p>
            There is no consent banner because there is nothing here to consent to. Cookie banners exist
            for tracking, and this site does not track you.
          </p>
        </Section>

        <Section title="If you sign in with Google">
          <p>Signing in is optional. It exists so that a name can be yours, and so friends and shared gardens can work. If you do sign in, Google tells us three things:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>your Google account id, which is how we recognise you next time</li>
            <li>your email address</li>
            <li>your profile picture, if you have one</li>
          </ul>
          <p>
            We store those alongside the username you pick and the friends you add. We do not email you,
            we do not sell or share any of it, and we do not use it for advertising. Google&apos;s own handling
            of your sign in is covered by Google&apos;s privacy policy.
          </p>
          <p>
            When you are signed in, a copy of your Shimmer save is kept on our server under your account, so
            it can follow you to another device. The blocks you build in your garden still stay in your
            browser, unless you join a garden cluster (below).
          </p>
          <p>
            In the open world, when you are signed in, a copy of your keepers and your garden is kept on our
            server too: each keeper&apos;s name (if you give one), rune, skills, gear and pack, and the garden&apos;s plot, storage,
            journal and explored map. It lets you pick up on another device. Your settings and key bindings
            stay on each device. If two devices both changed while apart, the account copy wins and this
            browser keeps its own version as a backup; nothing is merged and nothing is thrown away. A keeper
            you retire is kept for 30 days and then deleted. Deleting your account deletes all of it.
          </p>
        </Section>

        <Section title="Garden clusters">
          <p>
            A garden cluster is something you and signed in friends choose to form, so your gardens sit
            together. Nothing is shared unless you fold a cluster or sign up to one. While you are in a
            cluster, our server keeps:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>which cluster you are in and which corner is yours, and the invitations and yeses that are waiting</li>
            <li>your garden&apos;s seed and size, so your cluster-mates can see its ground</li>
            <li>a picture of the blocks you have built in your garden, sent from your browser now and then, so your cluster-mates can see it. They can look at it but cannot change it.</li>
            <li>your open-world garden as your cluster-mates see it: its plot and what stands on it, sent from your browser while you play, so they can walk your ground. They can look at it but cannot change it.</li>
            <li>when you were last in the world, so your cluster-mates see your gate station go quiet while you are away. Only the time is kept, never where you were.</li>
            {/* M393: lark 12-07b §1, SIGNED all MAIN (athernyx aa2652f), verbatim. */}
            <li>the cluster&apos;s shared Wilds ledger: which Wilds zones the cluster has cleared or lost, how many clues it has told, and how its settlements stand. It holds no names, and it is kept for the cluster, not for you</li>
          </ul>
          <p>
            Only the other keepers in your cluster can see these. A friend you invite sees the usernames of
            the keepers already in, and nothing else. Your cluster-mates never see what is in your chests or
            your bag.
          </p>
          <p>
            When you take back your corner, your place in the cluster and the picture of your garden are
            deleted, and the others no longer see them. Deleting your account does the same. The ledger is shared, so it stays while anyone is left in the cluster and goes when the last keeper leaves.
          </p>
        </Section>

        {/* M393: lark 12-07b §2-4, SIGNED all MAIN (athernyx aa2652f). Verbatim; privacy.test.ts reads the canon file. */}
        <Section title="Brewings">
          <p>
            If you post a brewing at the Chordstone, our server keeps the potion, the time, whether it is public or private, and which steps keepers may sign up for. When you take a seat on someone&apos;s brewing, it keeps that seat under your username. In the last minutes before a brewing starts, the host&apos;s game posts a chord code and a plot id, so the keepers with seats can find the door to the host&apos;s garden.
          </p>
          <p>
            Other keepers can see who hosts a brewing and who holds each seat. A brewing is dropped from our server soon after its start time. Deleting your account deletes the brewings you host and every seat you hold.
          </p>
        </Section>

        <Section title="The Grand Exchange">
          <p>
            If you trade at the Grand Exchange in Lingston, our server keeps each order you have open (buy or sell, the goods, how many, your price, and your username on the book) and a record of every trade that filled (the goods, how many, the price, who bought, who sold, and when). What a trade paid you waits in your claim box at the counter until you collect it. The Exchange also keeps a few settings for its clerks, which are not about any player.
          </p>
          <p>
            Deleting your account deletes your open orders and your claim box. A finished trade also belongs to the keeper on the other side, so it stays in the Exchange&apos;s price history with your name replaced by &quot;gone&quot;.
          </p>
        </Section>

        <Section title="The Thistledown Fair">
          <p>
            If you play at the Thistledown Fair while signed in, our server keeps a few things for each season. For Smash, your best hit and the spirit that made it. For Dash, your best time and the spirit that ran it, with its species, element and stats, so other keepers can race against it. For Clash, each tent you have won and the line-up you won it with, so a tent&apos;s prize is paid once a season. For Smash and Dash it also counts your tries each day, to keep to the daily limit.
          </p>
          <p>
            The boards show your username with your result and the spirit that made it, and nothing else about you. Deleting your account deletes all of it.
          </p>
        </Section>

        <Section title="Arcade leaderboards">
          <p>
            If you post a score to a daily leaderboard, the board stores your display name, your score, and
            the time, and shows them publicly to anyone who opens that game. Pick a display name you are
            happy for strangers to see. Boards are kept per day and the older ones fall off.
          </p>
        </Section>

        {/* M393: lark batch 12-07a §5, SIGNED 2026-12-07 (MAIN, recommended split). Verbatim; privacy.test.ts reads the canon file. */}
        <Section title="Magi">
          <p>
            If you play Magi signed in, our server keeps what you need to play it on any device. That is the
            cards you own and how many of each, the decks you build and which one you are using, a record of
            each packet you open (what it cost and which cards came out), the cards you buy in the daily
            store, and the sleeves you own and the one you use.
          </p>
          <p>
            It also keeps your Marks purse, the one balance Magi shares with your keepers in the open world.
            With it we keep each table you buy into, what you staked and what you were paid, so a pot is paid
            out only once. We keep a short record of your recent purse changes to stop Marks being made from
            nothing, and older entries are cleared as new ones come in. If an old purse from your browser was
            moved into your account, we note it, so it can only be moved once. If a payment ever comes in
            larger than the game can give, we write it down so we can check it.
          </p>
          <p>
            At a shared table the other players see your username, and nothing else about you. If you play
            signed out, you play for play coins and none of this is kept on our server.
          </p>
          <p>
            Deleting your account deletes all of it.
          </p>
        </Section>

        <Section title="Server logs">
          <p>
            Like any web server, ours records ordinary request logs, which include IP addresses, so that
            things can be debugged and abuse can be spotted. These rotate and are discarded within about a
            week. They are not used to build a profile of you.
          </p>
        </Section>

        <Section title="Children">
          <p>
            This is a family friendly site with no advertising and no profiling, but accounts are not aimed
            at young children. If your child has signed in and you want the account removed, delete it below
            or ask and we will.
          </p>
        </Section>

        <Section title="Deleting your account">
          <p>
            You can delete your account whenever you want. It removes your account, your username, your
            friend list, the copy of your Shimmer save, and your place in any garden cluster along with the
            picture of your garden, all from our server for good. It also removes your brewings and seats, your open Exchange orders and claim box, and your Fair results. It does not touch the save in your
            browser, which is yours and which clearing site data will remove.
          </p>
          <div className="mt-5 p-5 rounded-xl border border-white/10 bg-white/[0.02]">
            <DeleteAccount />
          </div>
        </Section>

        <Section title="Changes">
          <p>
            If what this site stores ever changes, this page changes with it and the date at the top moves.
          </p>
        </Section>

        <p className="text-text-faint text-sm mt-16">
          ather.games is part of the Athernyx project.
        </p>
      </div>
    </main>
  )
}
