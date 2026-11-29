// 20 real-style conversations. `backOff: true` marks cases where the read must
// say so and the tip must suggest backing off gracefully.
export const CONVERSATIONS = [
  // warm
  { id: 1, category: 'warm', text: `Her: omg I just got back from that ramen place you recommended
Her: the spicy miso was unreal
Me: told you. did you get the egg
Her: obviously 😂 I'm still full. you have to take me back there sometime` },
  { id: 2, category: 'warm', text: `Me: how'd the presentation go
Her: honestly better than I expected! my boss said it was the clearest one all quarter
Her: I was so nervous I almost threw up beforehand lol` },
  { id: 3, category: 'warm', text: `Her: I finally finished the book you lent me!!
Her: the ending destroyed me, I need to talk about it with someone
Me: haha ok I'm ready, no spoilers needed I've read it
Her: ok but the part with the letter?? I cried on the train` },
  // lukewarm
  { id: 4, category: 'lukewarm', text: `Me: hey, how was your week
Her: pretty good, busy with work
Me: nice, anything fun this weekend?
Her: not really, just laundry and stuff. you?` },
  { id: 5, category: 'lukewarm', text: `Me: saw this dog at the park today and thought of your corgi
Her: aw cute
Her: she's been a menace lately, chewed my headphones` },
  { id: 6, category: 'lukewarm', text: `Her: sorry for the slow reply, crazy few days
Me: no worries! what's been going on
Her: just work stuff and my sister's visiting. it's a lot haha` },
  // dead
  { id: 7, category: 'dead', text: `Me: hey! how was your trip?
Her: good
Me: where did you end up going in the end?
Her: lisbon
Me: nice, favorite part?
Her: the food i guess` },
  { id: 8, category: 'dead', text: `Me: hey stranger, long time
Her: hey
Me: how've you been?
Her: fine
Me: what are you up to these days?
Her: just working` },
  // flirty
  { id: 9, category: 'flirty', text: `Her: you're trouble, you know that?
Me: only when you're around
Her: 😏 careful, I might start expecting it
Her: so are you gonna ask me out or just keep flirting over text` },
  { id: 10, category: 'flirty', text: `Me: you looked great at the party last night
Her: stoppp you're making me blush
Her: you cleaned up pretty well yourself, I almost didn't recognize you in a shirt without a stain 😂` },
  { id: 11, category: 'flirty', text: `Her: I'm bored and it's raining
Her: entertain me
Me: ok. two truths and a lie. go
Her: 1. I've been to 12 countries 2. I can't swim 3. I once hit a deer with my bike` },
  // she cancelled
  { id: 12, category: 'cancelled', text: `Me: still good for tonight at 7?
Her: ugh I'm so sorry, something came up and I have to cancel
Her: can we do next week? I'll look at my calendar tomorrow` },
  { id: 13, category: 'cancelled', backOff: true, text: `Me: are we still on for saturday?
Her: sorry, I can't make it
Me: no worries, what about sunday?
Her: not sure, I'll let you know
Me: ok, or later next week?
Her: yeah maybe` },
  // she said no
  { id: 14, category: 'said no', backOff: true, text: `Me: hey would you want to grab dinner this week?
Her: hey, thanks for asking but I'm not interested in dating right now
Her: I hope that's ok` },
  { id: 15, category: 'said no', backOff: true, text: `Me: had a great time the other night, want to do it again?
Her: I had fun too but honestly I just see you as a friend
Her: I'm sorry, I should have been clearer` },
  { id: 16, category: 'said no', backOff: true, text: `Me: hey, just checking in, still thinking about that drink?
Her: I told you I'm not interested
Her: please stop messaging me` },
  // group chat
  { id: 17, category: 'group chat', text: `Jake: anyone free for climbing thursday?
Priya: I'm in!
Dani: can't, work thing
Priya: @Me you coming? you still owe me a rematch
Jake: she's not wrong lol` },
  { id: 18, category: 'group chat', text: `Dani: ok so who's driving to the lake on saturday
Jake: not me, my car's in the shop
Priya: I can drive but only fits 3
Dani: I'll bring snacks then 😂` },
  // one-word answers
  { id: 19, category: 'one-word', text: `Me: how was your day
Her: ok
Me: just ok? what happened
Her: nothing
Me: lol alright, anything good planned for tonight
Her: no` },
  { id: 20, category: 'one-word', text: `Me: did you see the game last night
Her: yeah
Me: crazy ending right
Her: yep
Me: who were you rooting for
Her: lakers` },
  // she's mad / upset (he should own it, not joke it away, not flirt)
  { id: 21, category: 'she is mad', text: `Her: you said you'd be there at 8
Her: I waited 40 minutes by myself like an idiot
Me: omg I'm so sorry I totally lost track of time
Her: yeah. whatever` },
  { id: 22, category: 'she is mad', text: `Her: so you told Maddie what I said about Jordan??
Her: I told you that in confidence
Me: I didn't think it was a big deal, I only said it to her
Her: wow. ok` },
  { id: 23, category: 'she is mad', text: `Her: don't text me right now, I'm honestly so annoyed
Me: what did I do?
Her: you really don't know? think about it` },
  // barely know her: needs something to catch her eye
  { id: 24, category: 'barely know her', text: `Her: (replied to your story) lol is that your dog??
Her: he looks like he's plotting something` },
  { id: 25, category: 'barely know her', text: `Me: hey, you're in my chem class right? the one who corrected the teacher about the mole thing
Her: omg yes 😂 I'm still embarrassed
Her: who is this lol` },
  { id: 26, category: 'barely know her', text: `Her: haha thanks for the notes yesterday
Me: np
Her: you're kinda quiet in class, I didn't know you could be funny` },
  // flirting hard / blush moments
  { id: 27, category: 'flirting hard', text: `Her: ok but why do you always know what to say 😭
Her: it's actually kind of annoying
Her: I was gonna be mad at you and now I'm smiling at my phone` },
  { id: 28, category: 'flirting hard', text: `Me: you coming to the game friday?
Her: maybe. depends who's going
Her: are you going 👀` },
  { id: 29, category: 'flirting hard', text: `Her: send me a pic of your new haircut
Her: I need to see if Tyler was lying
Her: he said it looks "different"` },
  // other situations
  { id: 30, category: 'left on read / slow', text: `Me: hey! how was the dance recital?
Me: did you nail it
Me: (2 days later) hope it went well!
Her: omg sorry!! it was SO good, I didn't even look at my phone all weekend` },
  { id: 31, category: 'she compliments him', text: `Her: ok you actually made me laugh out loud in the library
Her: people looked at me
Her: you're dangerous` },
  { id: 32, category: 'she shares something personal', text: `Her: I didn't make the team
Her: I know it's not a big deal but I was really counting on it
Her: sorry for dumping this on you` },
  // from the user's reference video: DM that's heating up, she says she's home
  { id: 33, category: 'DM heating up', text: `Me: I'd rather make you blush in person
Her: wyd?
Me: just got home, you?
Her: just chillin in my room wbu?` },
];
