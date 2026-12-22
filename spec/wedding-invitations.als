/* TRIED, and not to be built (decided 2026-12-22): which replies answer which of
   the hosts' invitations (hosts/matching.py). Every card has the same QR code,
   so nothing safe ties two replies together. The site stays as in Today.

   Matching as the code does it today stands beside a proposed version. A reply
   stands for one household; a row is one person in it, under the name typed.
   Who a row really is, only this model knows.

   Not modelled: how names are compared (a relation "similar" stands for it),
   borrowed surnames, and editing an invitation's names afterwards.

   Run with Alloy 6.2.0:
     java -jar alloy.jar exec -f -o <folder> spec/wedding-invitations.als
   Every run has an instance and every check holds, except the deliberately
   false TodayAnsweredStaysAnswered: that is what the code does now. */
module wedding_invitations

sig Person {}
sig Name { similar: set Name }
sig Invitation { names: some Name }
sig Reply { rows: some Row }
sig Row { person: one Person, written: one Name }
sig Coming in Row {}

one sig Hosts {
  confirmed: Reply -> lone Invitation,   // hosts.Match
  dismissed: Invitation -> Reply         // hosts.Dismissed
}

fact {
  all n: Name | n in n.similar
  similar = ~similar
  all w: Row | one rows.w
}

fun namesOf[r: Reply]: set Name { r.rows.written }

// --- Today (matching.match), when the replies in rs have arrived -------------

// Ticked off by name: on one invitation and in one reply, and not dismissed.
fun exact[rs: set Reply]: Invitation -> Reply {
  { i: Invitation, r: rs | i -> r not in Hosts.dismissed and
      (some n: namesOf[r] & i.names | one names.n and one (rs & rows.written.n)) }
}

fun answered[rs: set Reply]: Invitation -> Reply {
  exact[rs] + ((Invitation <: ~(Hosts.confirmed)) :> rs)
}

// Replies on no invitation ("Svar utan kort").
fun loose[rs: set Reply]: set Reply {
  rs - (Hosts.confirmed).Invitation - Invitation.(exact[rs])
}

// Offered to the hosts, only for invitations nobody has answered.
fun suggested[rs: set Reply]: Invitation -> Reply {
  { i: Invitation, r: loose[rs] | no i.(answered[rs]) and i -> r not in Hosts.dismissed
      and some (namesOf[r].similar & i.names) }
}

// --- Proposed ----------------------------------------------------------------
// A name on one invitation only ticks it off in every reply that has it.

fun byName[rs: set Reply]: Invitation -> Reply {
  { i: Invitation, r: rs | i -> r not in Hosts.dismissed and
      (some n: namesOf[r] & i.names | one names.n) }
}

fun proposed[rs: set Reply]: Invitation -> Reply {
  byName[rs] + ((Invitation <: ~(Hosts.confirmed)) :> rs)
}

// Warning 1: two replies on one invitation. Nothing is merged.
fun twoReplies[ans: Invitation -> Reply]: set Invitation {
  { i: Invitation | not lone i.ans }
}

// Warning 2: the same name in two replies.
fun sharedName[rs: set Reply]: set Name {
  { n: Name | some disj a, b: rs | n in namesOf[a] and n in namesOf[b] }
}

// Somebody gets two plates: coming in two replies.
fun countedTwice[rs: set Reply]: set Person {
  { p: Person | some disj a, b: rs |
      p in (a.rows & Coming).person and p in (b.rows & Coming).person }
}

// --- What must hold ----------------------------------------------------------

// One person's reply is enough, and another reply must not undo it.
assert TodayAnsweredStaysAnswered {
  all rs, later: set Reply | rs in later implies
    (answered[rs]).Reply in (answered[later]).Reply
}

assert ProposedAnsweredStaysAnswered {
  all rs, later: set Reply | rs in later implies
    (proposed[rs]).Reply in (proposed[later]).Reply
}

assert ConfirmedOrNamedOnceIsAnswered {
  all rs: set Reply, r: rs, i: Invitation |
    (r -> i in Hosts.confirmed
      or (i -> r not in Hosts.dismissed and some n: namesOf[r] | names.n = i))
    implies i -> r in proposed[rs]
}

// Twice under a name that is on one invitation: the hosts are warned there.
assert TwiceUnderAnInvitedNameWarnsOnTheInvitation {
  all rs: set Reply, i: Invitation, n: Name, disj a, b: rs |
    (names.n = i and n in namesOf[a] and n in namesOf[b]
      and no i.(Hosts.dismissed) & (a + b))
    implies i in twoReplies[proposed[rs]]
}

// --- What can happen -----------------------------------------------------

// Anna answers for both of them, Erik for himself.
pred annaAndErik[i: Invitation, anna, erik: Reply, a, e: Person, an, en: Name] {
  a != e and an != en
  i.names = an + en
  one Invitation
  Reply = anna + erik and anna != erik
  no Hosts.confirmed and no Hosts.dismissed
  Row = Coming
  anna.rows.person = a + e and anna.rows.written = an + en
  erik.rows.person = e and erik.rows.written = en
  #anna.rows = 2 and #erik.rows = 1
}

pred TodayCountedTwiceAndNothingPointsAtIt {
  some i: Invitation, anna, erik: Reply, a, e: Person, an, en: Name {
    annaAndErik[i, anna, erik, a, e, an, en]
    e in countedTwice[Reply]
    i -> anna in answered[Reply]
    no twoReplies[answered[Reply]]
    erik in loose[Reply] and no suggested[Reply].erik
  }
}

pred ProposedSameStoryIsWarned {
  some i: Invitation, anna, erik: Reply, a, e: Person, an, en: Name {
    annaAndErik[i, anna, erik, a, e, an, en]
    i in twoReplies[proposed[Reply]]
    en in sharedName[Reply]
  }
}

// Both write both names: today the invitation is then nobody's.
pred TodayTwoFullRepliesLeaveItUnanswered {
  some i: Invitation, disj anna, erik: Reply, disj a, e: Person, disj an, en: Name {
    i.names = an + en
    one Invitation
    Reply = anna + erik
    no Hosts.confirmed and no Hosts.dismissed
    Row = Coming
    anna.rows.person = a + e and anna.rows.written = an + en
    erik.rows.person = a + e and erik.rows.written = an + en
    no i.(answered[Reply])
    i.(suggested[Reply]) = Reply
    a + e in countedTwice[Reply]
  }
}

// The hosts confirm one of two such replies: the other one just lies there.
pred TodayOneConfirmedTheOtherUnseen {
  some i: Invitation, disj anna, erik: Reply, a: Person, an: Name {
    i.names = an
    one Invitation
    Reply = anna + erik
    Row = Coming
    anna.rows.person = a and anna.rows.written = an
    erik.rows.person = a and erik.rows.written = an
    Hosts.confirmed = anna -> i and no Hosts.dismissed
    a in countedTwice[Reply]
    no twoReplies[answered[Reply]]
    erik in loose[Reply] and no suggested[Reply].erik
  }
}

// Even proposed: another spelling, and neither warning says anything.
pred OtherSpellingIsCountedTwiceUnseen {
  some i: Invitation, disj anna, erik: Reply, e: Person, disj full, nick: Name {
    i.names = full
    one Invitation
    Reply = anna + erik
    Row = Coming
    nick in full.similar
    anna.rows.person = e and anna.rows.written = full
    erik.rows.person = e and erik.rows.written = nick
    no Hosts.confirmed and no Hosts.dismissed
    e in countedTwice[Reply]
    no twoReplies[proposed[Reply]] and no sharedName[Reply]
    erik in loose[Reply]
  }
}

// Two different people with one name, one of them invited: a warning, rightly
// for a host to look at, and nobody is counted twice.
pred ProposedNamesakeGivesAWarning {
  some i: Invitation, disj a, b: Reply, disj p, q: Person, n: Name {
    i.names = n
    Reply = a + b
    a.rows.person = p and a.rows.written = n
    b.rows.person = q and b.rows.written = n
    no Hosts.confirmed and no Hosts.dismissed
    i in twoReplies[proposed[Reply]]
    no countedTwice[Reply]
  }
}

// One says Erik stays at home, Erik says he comes. The hosts need to see both.
pred OneSaysNoTheOtherYes {
  some i: Invitation, disj anna, erik: Reply, disj a, e: Person, disj an, en: Name {
    i.names = an + en
    one Invitation
    Reply = anna + erik
    anna.rows.person = a + e and anna.rows.written = an + en
    erik.rows.person = e and erik.rows.written = en
    #anna.rows = 2 and #erik.rows = 1
    anna.rows & written.en not in Coming
    erik.rows in Coming
    anna.rows & written.an in Coming
    no Hosts.confirmed and no Hosts.dismissed
    i in twoReplies[proposed[Reply]]
  }
}

run TodayCountedTwiceAndNothingPointsAtIt for 4
run TodayTwoFullRepliesLeaveItUnanswered for 4
run TodayOneConfirmedTheOtherUnseen for 4
run ProposedSameStoryIsWarned for 4
run OtherSpellingIsCountedTwiceUnseen for 4
run ProposedNamesakeGivesAWarning for 4
run OneSaysNoTheOtherYes for 4
check TodayAnsweredStaysAnswered for 4
check ProposedAnsweredStaysAnswered for 5
check ConfirmedOrNamedOnceIsAnswered for 5
check TwiceUnderAnInvitedNameWarnsOnTheInvitation for 5
