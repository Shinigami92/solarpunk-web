import type { SiteId } from '../world/plan/layout.ts';
import type { RoomKind } from '../world/rooms/houses.ts';
import type { LobbyKind } from '../world/towers/lobby-list.ts';

/** Somebody who is at home in an open house and likes to talk about it. */
export interface Host {
  name: string;
  /** What they do here, shown next to the name. */
  trade: string;
  /** Who the player expects to see with this name. */
  look: 'woman' | 'man';
  old?: true;
  /** The site that wakes this host. Without one, the flowers of the block do. */
  after?: SiteId;
  /** The first words for a guest. */
  welcome: string;
  /** While the quarter still sleeps. */
  asleep: readonly string[];
  /** After it has woken up. */
  awake: readonly string[];
}

/** A second house of the same kind has the second host. */
const HOSTS: Record<RoomKind | LobbyKind, readonly Host[]> = {
  cafe: [
    {
      name: 'Oska',
      trade: 'Café on the terraces',
      look: 'man',
      after: 'solar',
      welcome:
        'Come in, come in! Sit wherever you like. Nobody pays here, you just stay for a while.',
      asleep: [
        'The mirrors stand crooked, so my roaster stays cold. We drink mint tea until the sun comes back.',
        'It is a quiet day. The cups have not had this much rest in years.',
        'Take the seat by the window. From there you see the hill turn golden in the evening.',
      ],
      awake: [
        'Smell that? Roasted with nothing but sunlight. The Solar Array has a beam to spare for us.',
        'The gardeners come down at noon, all at once. Then this room is louder than the trams.',
        'Every cup here was made in the pottery at the market. No two of them match, and that is how we like it.',
        'My grandmother drew the tables on the back of a seed bag. We still have the bag.',
      ],
    },
    {
      name: 'Lene',
      trade: 'Café at the canals',
      look: 'woman',
      after: 'water',
      welcome: 'Hello, you! Mind the step, it catches everybody once. What may I bring you?',
      asleep: [
        'The canal makes no sound at the moment. I never knew how much I listen to it.',
        'I keep the lamps low. The batteries have to last until somebody wakes the wheels.',
        'The boats lie still, so the whole crew of the ferry sits in here and plays cards.',
      ],
      awake: [
        'When the lock opens, my spoons rattle. It is the nicest sound of the day.',
        'The ducks know when we bake waffles. They stand in the door like customers.',
        'Try the plum cake. The tree it comes from grows on the roof.',
        'In the evening the lamps swim in the water. Come back then and take the seat by the window.',
      ],
    },
    {
      name: 'Teo',
      trade: 'Café of the towers',
      look: 'man',
      welcome:
        'Take a breath, the towers are not going anywhere. Tea, coffee or something with bubbles?',
      asleep: [
        'The lifts stand still, so people drink their tea down here and look up a lot.',
        'My window used to be full of lights in the evening. I count the dark floors now.',
        'The Solar Lily has been closed for weeks. I still set a table for its gardeners.',
      ],
      awake: [
        'From the terraces they lower a basket on a rope, and I fill it with buns. Every morning.',
        'Did you see the colours come back? All my guests ran out with their cups. I got most of them back.',
        'The best place for a cup of tea is a skybridge. The second best is that chair.',
        'Somebody proposed at that table yesterday. They said yes. Cake for everybody!',
      ],
    },
    {
      name: 'Malin',
      trade: 'Farm café in the wetlands',
      look: 'woman',
      after: 'water',
      welcome:
        'You found us! Hardly anybody comes this far by accident. Sit down, the soup is warm.',
      asleep: [
        'The fields need the water from the channel. Until then, we eat what is in the cellar.',
        'At night I hear one single frog. I have given it a name, so that it feels less alone.',
        'Boots may stay on. The floor has seen worse than you.',
      ],
      awake: [
        'Everything grows at once! We eat salad for breakfast, and nobody complains. Yet.',
        'The rice stands knee-deep in the sky, that is what it looks like in the morning.',
        'The storks have come back to the roof. It rattles so loudly that I have stopped the clock.',
        'Take the way along the water when you leave. The dragonflies know it, too.',
      ],
    },
  ],
  library: [
    {
      name: 'Henrike',
      trade: 'Library of the old centre',
      look: 'woman',
      old: true,
      welcome:
        'Welcome to the library. Whisper if you like, but nobody has to. The tree enjoys a good story.',
      asleep: [
        'I read to the tree every morning. It has not lost a leaf, so something must be right.',
        'The letters of Juna are not here. She left them outside, where people would find them.',
        'Go up to the gallery. The oldest maps of the city are there, from before the canals.',
      ],
      awake: [
        'The children have borrowed every single book about flowers. All of them. I am so happy.',
        'You can take a book along. Bring it back when you know the ending.',
        'The tree was a cutting from the park. It has read more than all of us.',
        'Somebody will write down what you did for the city. I have already kept a place on the shelf.',
      ],
    },
  ],
  bakery: [
    {
      name: 'Bruno',
      trade: 'Bakery',
      look: 'man',
      welcome: 'Good morning! It is always morning in a bakery. Careful, the trays are hot.',
      asleep: [
        'The oven still has its embers. An old oven like this one forgets nothing.',
        'The dough takes its time today. It feels it when the city sleeps, I am sure of it.',
        'Here, take a roll. Nobody walks well with an empty stomach.',
      ],
      awake: [
        'I ran out of bread before noon! That has not happened since the lights went out.',
        'The grain grows on the towers, eighty metres above the street. It gets more sun than we do.',
        'Listen to the crust when it cools down. It sings. Every baker will tell you so.',
        'The bell of the clock tower wakes me at four. By then the oven has been awake for an hour.',
      ],
    },
    {
      name: 'Amira',
      trade: 'Bakery on the hill',
      look: 'woman',
      after: 'solar',
      welcome:
        'Good morning, early bird! You look like somebody with a long way ahead. Take a bun along.',
      asleep: [
        'The oven runs on the last bit of sunlight from the roof. I bake small rolls, they need less.',
        'You carry a seed bag like Juna did. She always came by before she went down to the city.',
        'I leave the door open. A street without the smell of bread is only a road.',
      ],
      awake: [
        'The whole hill has sunlight again, and I have dough up to my elbows. What a day!',
        'I have named a bread after the seeds. It is round, and everybody wants to be the one who finds it.',
        'The pilots of the airships buy my rolls. My bread sees more of the world than I do.',
        'Flour from the wetlands, honey from the roofs, apples from next door. That is all it takes.',
      ],
    },
    {
      name: 'Jonte',
      trade: 'Bakery at the canals',
      look: 'man',
      after: 'water',
      welcome:
        'Hello! The bread is on the left, the sweet things are on the right, and the ducks wait outside.',
      asleep: [
        'My mill stands in the canal. No water, no flour. I am baking with what is left in the sacks.',
        'It is so quiet that I can hear the dough rise. I am not joking.',
        'The boat with the salt lies in front of the lock. It can wait. Salt is patient.',
      ],
      awake: [
        'The mill turns! Hear that rumble below the floor? That is tomorrow turning into bread.',
        'I deliver by boat now. You should see how the ducks follow it.',
        'Never feed bread to ducks, they say. So I bake them their own, with oats and peas.',
        'A canal house always leans a little. You get used to it, only the cakes do not.',
      ],
    },
  ],
  pottery: [
    {
      name: 'Paulina',
      trade: 'Pottery',
      look: 'woman',
      after: 'wind',
      welcome: 'Come closer, but keep your sleeves away from the wheels. Clay gets everywhere.',
      asleep: [
        'Without the wind there is not enough power for the kiln, so the shelves fill up with raw pots.',
        'I turn the wheel with my foot now. My left leg has become quite strong.',
        'This clay comes from the canals. Every pot holds a little of the city.',
      ],
      awake: [
        'The kiln ran all night. Opening its door feels like a birthday, every time.',
        'That blue took me eleven years. It is the colour of the sky five minutes after the sun is gone.',
        'A bowl that wobbles is not wrong. It is just talking to you.',
        'If you find a cracked pot in the city, bring it. We fill the cracks with gold.',
      ],
    },
    {
      name: 'Dario',
      trade: 'Pottery at the canals',
      look: 'man',
      after: 'water',
      welcome: 'Oh, guests! Wait, my hands. No, better not shake them. Welcome!',
      asleep: [
        'The clay dries out faster than I can work. It misses the damp air of the canals.',
        'My wheel ran on water. Now it is a very heavy table.',
        'Look at the test tiles over there. Every one of them is a colour that went wrong nicely.',
      ],
      awake: [
        'The wheel spins by itself again. I only have to hold on and think of something round.',
        'I make the tiles for the bridges. When you cross one, look down now and then.',
        'The fish in the glaze are real ones. I mean, I have met them.',
        'The trick is to stop one moment before it is perfect.',
      ],
    },
  ],
  workshop: [
    {
      name: 'Viggo',
      trade: 'Repair workshop',
      look: 'man',
      after: 'tram',
      welcome: 'Hello! Broken or curious? Both are fine here. Most people are both.',
      asleep: [
        'So many things stopped at once that I have run out of shelves for them.',
        'That radio has been silent for weeks. I think it waits for something worth playing.',
        'Nothing in here is rubbish. It just has not found its next job.',
      ],
      awake: [
        'Since the trams run again, everybody wants a bicycle that can race them.',
        'The secret of a good repair is to be able to repair it again.',
        'On Thursdays the children take things apart. On Fridays we look for the screws.',
        'That little rotor over there lights a whole kitchen. Two girls from the school built it.',
      ],
    },
    {
      name: 'Runa',
      trade: 'Workshop below the towers',
      look: 'woman',
      welcome:
        'Come in, but watch the floor. If something small rolls towards you, stop it with your foot.',
      asleep: [
        'Everybody asks when the lifts run again. I say, when the light comes back. I only do screws.',
        'I have greased every wheel in this street. Now I start again at the beginning.',
        'If you need a tool, take it. The outline on the wall tells you where it wants to sleep.',
      ],
      awake: [
        'I fixed eleven bells today. The street sounds like a choir of bicycles.',
        'The towers get their spare parts from here. Imagine that, a tower that needs a washer.',
        'A bent wheel is only a circle with a story.',
        'I will teach you how to patch a tube. It takes four minutes and stays with you for life.',
      ],
    },
    {
      name: 'Henk',
      trade: 'Workshop of the wind quarter',
      look: 'man',
      old: true,
      after: 'wind',
      welcome:
        'Come in out of the wind! Or stay in the door and enjoy it. That is why we live here.',
      asleep: [
        'The rotors on the hill stand still. I oil them every day, so that they are not to blame.',
        'You hear nothing? Exactly. Here it should hum.',
        'A blade is like a bicycle wheel. Balance is everything, and the rest is patience.',
      ],
      awake: [
        'Listen, it hums! I had to hold on to the bench when it started. For joy, I mean.',
        'Every blade that is too old for the wind becomes a bench, a bridge or a slide.',
        'The birds have learned the way around the rotors. We paint one blade dark to help them.',
        'If your hat flies away here, look for it at the river. All of them land there.',
      ],
    },
  ],
  music: [
    {
      name: 'Saya',
      trade: 'Instrument maker',
      look: 'woman',
      after: 'water',
      welcome:
        'Oh, a visitor. Listen for a moment before you say anything. Hear how the room answers?',
      asleep: [
        'The strings are out of tune, all by the same amount. The whole city has gone flat.',
        'A cello needs a hundred years to learn to sing. I only help it with the first two.',
        'Wood remembers the weather. This piece here has heard forty summers.',
      ],
      awake: [
        'Do you hear it as well? Every flower in the city hums a note. Together they make a chord.',
        'We play on the square when the lamps light up. Everybody can join in, even with a spoon.',
        'This back is made of an old boat from the harbour. It sounds a little like waves.',
        'The bell stones below the lake and my cello share a tone. I have never found out who had it first.',
      ],
    },
    {
      name: 'Levin',
      trade: 'Music school of the centre',
      look: 'man',
      welcome: 'Sh, wait. There. That was the last note. Hello! Do you play? You will.',
      asleep: [
        'The square is so quiet that we practise with the door open. Somebody has to begin.',
        'Noor tunes her bells by ear, out there on the square. I tune my ears by her bells.',
        'We rehearse one piece only, for the day on which the city wakes up.',
      ],
      awake: [
        'We have played our piece! With all wrong notes, and nobody has ever clapped louder.',
        'Every street has its own rhythm. Walk along Sun Avenue and count to seven.',
        'The little ones start with the hang drum. You cannot play it badly, no matter how you try.',
        'Lend me your ears tonight. We play below the lily when the lamps go on.',
      ],
    },
  ],
  seeds: [
    {
      name: 'Marit',
      trade: 'Seed house',
      look: 'woman',
      old: true,
      welcome: 'Watch your head, the beans have reached the door. Welcome to the seed house!',
      asleep: [
        'Every drawer holds a plant that sleeps. Sleeping is not the worst thing, you know. It can end.',
        'The seedlings lean towards the garden with the mirrors. They wait for its light.',
        'Juna filled most of these drawers. Her handwriting is on the labels.',
      ],
      awake: [
        'They grew a hand wide in one night! I had to move the ladder three times.',
        'A seed can wait for a hundred years, and then it needs only a warm afternoon.',
        'Talk to the fern on the left. It is shy, but it listens.',
        'The fish feed the lettuce and the lettuce cleans the water. I only carry the bucket.',
      ],
    },
  ],
  study: [
    {
      name: 'Arvid',
      trade: 'Keeper of the wetlands',
      look: 'man',
      old: true,
      welcome: 'Come in, and close nothing. The swallows use the door as well.',
      asleep: [
        'The heron stands on one leg and waits. I do the same, with tea.',
        'The frogs are quiet. When the frogs are quiet, I write only one line in the book.',
        'Look through the telescope if you like. It points to the nest on the far bank.',
      ],
      awake: [
        'Fourteen kinds of dragonflies since this morning. I need a new notebook.',
        'The kingfisher is back! A blue spark, straight across the water.',
        'People call it a swamp. I call it the lungs of the city.',
        'If you walk slowly over the boardwalk, the frogs go on singing. That is the whole trick.',
      ],
    },
  ],
  home: [
    {
      name: 'Hanne',
      trade: 'At home on the terraces',
      look: 'woman',
      after: 'solar',
      welcome: 'The door is open, so come in! Shoes on or off, just as you like. There is tea.',
      asleep: [
        'We cook at noon now, while there is still some light. It tastes the same.',
        'The children have built a tent for the dark evenings. I am not allowed in without a password.',
        'That chair is for whoever comes by. Today that is you.',
      ],
      awake: [
        'The lamp above the table is on again. We just sat there and looked at it.',
        'You see the mirrors from the kitchen window. In the morning they wink.',
        'Take an apple. The tree in front of the house gives more than we can carry.',
        'I grew up in this room. My height is still on the door frame.',
      ],
    },
    {
      name: 'Bram',
      trade: 'At home at the canal',
      look: 'man',
      after: 'water',
      welcome:
        'Hello! Come in, nobody locks a door in this street. Watch out for the cat, if you find one.',
      asleep: [
        'Without the canal I sleep badly. Too quiet. My ears look for it all night.',
        'We share the warm blanket and the good lamp. It is not the worst way to spend an evening.',
        'The boat is not leaking, it is resting. Like everything here.',
      ],
      awake: [
        'Hear the water? Now I sleep like a stone again.',
        'I moor the boat below the window. My shopping comes in through there.',
        'Whatever you repair in this house, you find a drawing of a duck behind it. That was me, aged six.',
        'Sit down! Whoever sits at this table once gets a cup of their own.',
      ],
    },
    {
      name: 'Wanda',
      trade: 'At home in the wetlands',
      look: 'woman',
      old: true,
      after: 'water',
      welcome: 'Come in, come in, and shut nothing. The swallows want to get out again.',
      asleep: [
        'Fog and no light. I tell the evenings by the frogs.',
        'My soup has been on the stove since noon. There is always one plate too many, on purpose.',
        'You walked all the way out here? Then sit down first and talk later.',
      ],
      awake: [
        'The fields have their colours back. I had forgotten how loud green can be.',
        'I dry the reeds on the beams and make baskets in winter. Half the city carries one.',
        'At high water we move the chairs upstairs and carry on. A house can learn that.',
        'The storks were here before the roof was. We asked them politely.',
      ],
    },
    {
      name: 'Kaya',
      trade: 'At home in the towers',
      look: 'woman',
      welcome: 'Welcome! We live on the ground floor, so we have the shortest way to everybody.',
      asleep: [
        'The upper floors come down to us in the evening. Eleven people on one sofa, that is a record.',
        'I miss the hum of the lifts. Strange, what one can miss.',
        'The plants get my reading lamp for an hour a day. I read in the dark. I know the book.',
      ],
      awake: [
        'The neighbours are upstairs again. It is so quiet that I have invited them back.',
        'We have a list by the door. Who needs something writes it down, who has it brings it.',
        'Look out there: a garden on every roof. My grandparents had a car park.',
        'Our wall knows every colour we ever liked. Scratch it and you find my whole childhood.',
      ],
    },
    {
      name: 'Rosa',
      trade: 'At home by the market',
      look: 'woman',
      after: 'tram',
      welcome: 'In with you! The table is laid, it always is. One more is never a problem.',
      asleep: [
        'The market is half empty, so everybody brings what they have. We eat very strange things.',
        'We sing when the light goes. It helps, and nobody sees who is out of tune.',
        'My door squeaks. I leave it like that, then I know that somebody comes.',
      ],
      awake: [
        'I live twenty steps from the best tomatoes of the city. I have counted them. The steps.',
        'On market days this kitchen feeds fourteen. Yesterday it was nineteen.',
        'The trams wake me at six, and I love every single one of them.',
        'That blanket has a square from each neighbour. Yours is still missing.',
      ],
    },
    {
      name: 'Anton',
      trade: 'At home below the mirrors',
      look: 'man',
      old: true,
      after: 'solar',
      welcome: 'Oh, a guest! Sit down where the sun is. Or where it will be, in five minutes.',
      asleep: [
        'I polished the mirrors for forty years. Now I polish the spoons.',
        'They look at the ground, the poor things. Somebody has to turn their heads up again.',
        'My roof has its own small panel. It is enough for one lamp and one song.',
      ],
      awake: [
        "At four o'clock a spot of light walks across that wall. I have set a clock by it.",
        'They turn with the sun, and I turn with them. That is all the sport I do.',
        "I know who woke them up. I saw it from here. I will not tell, if you don't like fame.",
        'Forty years, and the light on the field still gets me out of my chair.',
      ],
    },
  ],
  school: [
    {
      name: 'Noam',
      trade: 'School at the towers',
      look: 'man',
      welcome:
        'Come in! We were just asking a question that nobody can answer. Those are the best ones.',
      asleep: [
        'We do sums by candlelight. The children say that numbers look older that way.',
        'Today we count which windows are dark. Tomorrow we want to know why.',
        'The class has written to the Solar Lily. Thirty-one letters. We wait.',
      ],
      awake: [
        'We had an hour of physics on the skybridge, and nobody wanted to come down again.',
        'Every child here has planted a tree. One of them is already taller than the school.',
        'There are no marks here. There are questions, and there is glue everywhere.',
        'They have drawn you, did you see? You have green hair and can fly.',
      ],
    },
    {
      name: 'Ines',
      trade: 'School at the market',
      look: 'woman',
      after: 'tram',
      welcome: 'Hello! You are in the middle of a lesson, but so is everybody, all their life.',
      asleep: [
        "The trams don't run, so half the class walks. They arrive with pockets full of beetles.",
        'We learn the songs without a piano for now. It is louder and much better.',
        'They asked me when the light comes back. I said: when somebody goes and does something.',
      ],
      awake: [
        'The old ones teach the young ones, and on Fridays it is the other way round.',
        'We learn fractions at the market. With cake it takes one morning.',
        'The kites on the ceiling have all flown. That one over there came back from the sea.',
        'Six of them want to be gardeners now. I wonder who gave them that idea.',
      ],
    },
  ],
  kitchen: [
    {
      name: 'Farid',
      trade: 'Shared kitchen at the market',
      look: 'man',
      after: 'tram',
      welcome: 'Hungry? Everybody is. Take a bowl, take a spoon, sit down next to somebody new.',
      asleep: [
        'The stoves get wood for now. The soup takes longer, so the stories get longer too.',
        "Who can't cook, washes up. Who can't wash up, sings. We need all three.",
        'Nobody in this quarter eats alone. That was the rule before the lights went out, and it stays.',
      ],
      awake: [
        'Two hundred plates at noon, and not one of them the same colour.',
        "What the market doesn't sell by evening goes into that pot. It was never the same soup twice.",
        'The secret is time. And thyme. I tell that joke every day.',
        'Everyone cooks here once a month. You find out a lot about people from their dumplings.',
      ],
    },
    {
      name: 'Pilar',
      trade: 'Shared kitchen at the canals',
      look: 'woman',
      after: 'water',
      welcome: 'Mind the hot pot! Good, you are fast. Sit down, it is nearly ready.',
      asleep: [
        'The boats bring no fresh water, so we carry it. My arms are splendid by now.',
        'Lentils again. But look how nicely I have arranged them.',
        'I leave a light in the window until the last one has eaten.',
      ],
      awake: [
        'The herbs come from the roof, the fennel by boat, and the hunger by itself.',
        'That long table was a jetty once. You can still see where the ropes were.',
        'In summer we carry the tables out and close the street. Nobody has ever complained.',
        'Peel or stir? Never mind, you are a guest. The first time, that is.',
      ],
    },
  ],
  herbs: [
    {
      name: 'Sefa',
      trade: 'Herb room on the terraces',
      look: 'woman',
      after: 'solar',
      welcome:
        'Breathe in first. Lavender on the left, mint on the right. Now, how can I help you?',
      asleep: [
        'The terraces are dry. I use what hangs up there, and I use it slowly.',
        'Many people sleep badly at the moment. Lemon balm, and somebody who listens. Mostly the second.',
        "I pick at dawn. The plants don't know that the city is asleep.",
      ],
      awake: [
        'Everything is in blossom at once. My nose needs a day off.',
        'Sage for the throat, yarrow for a cut, a walk for most of the rest.',
        'For broken bones we have the clinic. For everything around them you come to me.',
        "Smell this one. No, don't say anything. What do you remember?",
      ],
    },
    {
      name: 'Tove',
      trade: 'Herb room at the canals',
      look: 'woman',
      old: true,
      after: 'water',
      welcome:
        "Come in and don't mind the bundles. They only look as if they would fall on your head.",
      asleep: [
        'My water mint grows along the canal. It hangs its head at the moment, like all of us.',
        'I write down every plant by hand. In the dark one gets a very steady hand.',
        'Tea against sadness? There is one. It works best if you make it for somebody else.',
      ],
      awake: [
        'The meadowsweet is back at the bank. My grandmother used to say: then all is well.',
        "The drawers have no labels. If I can't smell what is in them, I should retire.",
        'The gardeners bring me what grows between the stones. They call it weeds. Ha!',
        'A drop of this behind each ear, and the mosquitoes find you boring.',
      ],
    },
  ],
  bath: [
    {
      name: 'Lior',
      trade: 'Bath house at the canals',
      look: 'man',
      after: 'water',
      welcome: 'Welcome. Leave your hurry at the door, there is a hook for it.',
      asleep: [
        'The water is only lukewarm at the moment. People still come. It is not about the water.',
        'We heat one pool for everybody. Never has the quarter known each other so well.',
        'Hold your hand in it and wait. Do you feel how slowly it moves? It is asleep too.',
      ],
      awake: [
        'The warmth comes from the bakeries and the workshops. Nothing gets lost in this street.',
        'The mosaic took nine years. If you look for the one blue fish that swims the other way, take your time.',
        'After us the water goes to the reeds, and from there back into the canal, cleaner than before.',
        'Mornings are for the old, evenings are for the lovers, and at noon I have it to myself.',
      ],
    },
    {
      name: 'Marta',
      trade: 'Bath house in the wetlands',
      look: 'woman',
      after: 'water',
      welcome:
        'You look like a long walk. Sit down at the edge, put your feet in, and the walk is over.',
      asleep: [
        'The spring is still warm. It comes from deep below, it never noticed that anything is wrong.',
        'I light candles between the reeds. The frogs approve.',
        "The farmers come after work and don't say a word. That is the best kind of talk.",
      ],
      awake: [
        'Peat, chamomile and a little salt. In an hour you will not remember what you were worried about.',
        'In the morning the herons stand outside at the window. I think they are jealous.',
        'In winter it snows on the roof, and in here you sit in the summer. That is all I ever wanted.',
        'The steam goes up into the beds under the roof. We have lemons, out here!',
      ],
    },
  ],
  theatre: [
    {
      name: 'Zeno',
      trade: 'Puppet theatre at the garden',
      look: 'man',
      old: true,
      after: 'garden',
      welcome: 'Psst! The puppets are resting. No, come in, they love an audience.',
      asleep: [
        'We play by candlelight, and the shadows are twice as good as the puppets.',
        "Tonight: the city that fell asleep. I don't know the end yet. Do you?",
        'The dragon is out of order. Its fire was a lamp.',
      ],
      awake: [
        'Now I know how the play ends. A gardener comes. Everybody claps at that part.',
        'Each puppet has the hands of somebody from this street. They come and complain about the likeness.',
        'The king has lost his crown four times this week. He is played by a radish now.',
        'The smallest sit in front, the tallest at the back, and whoever cries gets to hold the dog.',
      ],
    },
    {
      name: 'Colette',
      trade: 'Puppet theatre at the market',
      look: 'woman',
      after: 'tram',
      welcome:
        'Two more minutes, I am sewing on a nose. Take a seat, all of them are the best ones.',
      asleep: [
        'Without the trams the seats stay empty. So I play for the puppets. They are very strict.',
        'I repair costumes. A cloak for the moon, it has worn through at the elbows.',
        'At times I open the curtain, just to see if it still knows how.',
      ],
      awake: [
        'Sold out! Well, nobody pays, but you know what I mean. They sit on the window sills.',
        'The wolf is nice in our plays. The children voted on it.',
        'That curtain was the sail of a ferry. When it opens you still smell the sea.',
        'My favourite sound? The second before they laugh.',
      ],
    },
  ],
  sails: [
    {
      name: 'Ragna',
      trade: 'Sail loft at the wind park',
      look: 'woman',
      after: 'wind',
      welcome:
        'Soft shoes only, please, you are walking on a sail. Everything big in here lies on the floor.',
      asleep: [
        'The turbine stands still, and so does my needle. I mend kites instead.',
        'Listen to the ropes when the door is open. They know the wind before I do.',
        'That sail has one tear, right in the middle. I have looked at it for three weeks.',
      ],
      awake: [
        'Did you see it turn? Forty-two metres of my stitches are going round up there!',
        'Each sail gets one red thread. Nobody sees it from below. I do.',
        'When a sail is too old for the wind it becomes an awning, then a bag, and then a kite.',
        'The small windmills on the shelf are models. If a small one sings, the big one will hum.',
      ],
    },
    {
      name: 'Joost',
      trade: 'Sail loft at the canals',
      look: 'man',
      old: true,
      after: 'water',
      welcome:
        'Come aboard! Well, it is a house, but the floor creaks like a deck, so we call it a ship.',
      asleep: [
        'No water in the lock, no boats, no torn sails. I plait ropes, just to keep the fingers warm.',
        'The figurehead by the wall has no ship any more. She guards the coffee.',
        'I have tied every knot I know. Then I untied them. It is a long winter for a sailmaker.',
      ],
      awake: [
        'Three sails since breakfast! They all want to be out on the water at the same time.',
        'The striped one goes to the ferry. You can see it from every bridge.',
        'There are two hundred knots on that board, and one of them is wrong. The children know which.',
        'A good sail is like a good neighbour. It gives a little, and it holds.',
      ],
    },
  ],
  farm: [
    {
      name: 'Dalia',
      trade: 'Indoor farm at the market',
      look: 'woman',
      after: 'tram',
      welcome: 'Hello! Careful, the lettuce is on your left, on your right, and above you.',
      asleep: [
        'The pumps run on the bicycle at the wall. One hour of riding for one salad.',
        'The fish keep the water moving. They have understood that this is teamwork.',
        'Sprouts need nearly no light. We eat a lot of sprouts at the moment.',
      ],
      awake: [
        'The fish feed the plants, the plants clean the water, and I get the tomatoes. A good deal.',
        'From seed to plate it takes this basil forty steps. I have walked them.',
        'In that corner we grow mushrooms on coffee from the cafés. They never complain about the smell.',
        'Two floors of field and not one tractor. My grandfather would not believe a word of it.',
      ],
    },
    {
      name: 'Piet',
      trade: 'Pond farm in the wetlands',
      look: 'man',
      after: 'water',
      welcome: 'Come in out of the wind! It smells of water in here, but in a good way.',
      asleep: [
        'The big pond outside is low, so the small fish have moved in with me. We get along.',
        'I count the watercress every morning. It is not necessary, but it calms me.',
        'Duckweed doubles in two days, light or no light. If only everything were like that.',
      ],
      awake: [
        'The water from the channel is back, and the carp jump for it. Did you hear them?',
        'At night that wheel lifts the water up, and all day it finds its own way down, past eleven kinds of green.',
        'Everything out here floats if you wait long enough. Even the garden beds.',
        'Take some cress with you. No, more. It is back tomorrow, I promise.',
      ],
    },
  ],
  stars: [
    {
      name: 'Edda',
      trade: 'Star room on the terraces',
      look: 'woman',
      old: true,
      after: 'solar',
      welcome: 'Wait a moment until your eyes know the dark. There. Now you can come in.',
      asleep: [
        'Since the lights went out I see stars that I only knew from books. There is that, too.',
        'I have a list of everything I have found up there. There are four things that nobody has named yet.',
        'The big telescope is patient. It has waited longer than this for a clear night.',
      ],
      awake: [
        'The city glows again, but softly. We had a long talk with those who make the lamps.',
        'That ceiling shows the sky of the night when the first tree of the city was planted.',
        'The rings and balls are our sun with its family. We are the small blue one. Always look for the blue one.',
        'People come up here with big worries and go down with small ones. It is only a matter of scale.',
      ],
    },
    {
      name: 'Navid',
      trade: 'Star room of the towers',
      look: 'man',
      welcome: 'Welcome! Lie down on the cushions if you like. That is the best way to look up.',
      asleep: [
        "You can't see much between the towers. So we have painted what is behind them.",
        'A child asked me where the stars are during the day. At work, I said. Like everybody.',
        'That lamp makes stars when it works. For now we have candles and imagination.',
      ],
      awake: [
        'Look, the lamp is on again! Two thousand stars, and I made every hole by hand.',
        'The lift to the sky is over there in the sea, and I still get dizzy on this ladder.',
        'The red dot is Mars. The other red dot is jam. We have many young visitors.',
        'At eight we turn off the lights of the whole quarter for ten minutes. Nobody stays at home for that.',
      ],
    },
  ],
  glass: [
    {
      name: 'Sunniva',
      trade: 'Glass workshop at the canals',
      look: 'woman',
      after: 'water',
      welcome: 'Stop! Good. Now walk slowly, and keep your elbows close. Then it is a lovely shop.',
      asleep: [
        'The furnace sleeps. Without it glass is only sand with a good idea.',
        'I sort the shards by colour. It is the quietest puzzle in the world.',
        'Hold that bottle against the window. The canal used to have exactly this green.',
      ],
      awake: [
        'The furnace is on, it is warm in here, and everybody is suddenly my friend.',
        'One breath for a glass, two for a bottle, and for the big lamp I need my brother.',
        'Every window in this street was once a jar, and some day it will be one again.',
        'The float in the net is a mistake. I like it more than anything that went right.',
      ],
    },
    {
      name: 'Goran',
      trade: 'Glass workshop at the market',
      look: 'man',
      old: true,
      after: 'tram',
      welcome: 'Come closer to the fire! Not that close. Yes, there is perfect.',
      asleep: [
        'A furnace that is cold has to be built again. So I keep a very small flame, day and night.',
        'I miss the glow. My whole face used to be warm, and only on one side.',
        'I draw lamps for the day when there is light for them. The wall is full already.',
      ],
      awake: [
        'It is like honey, and like the sun, and it does not forgive you if you look away.',
        'The coloured window took two winters. It shows the market. You find me at the bottom, with the pipe.',
        'I learned it from a woman who could blow a swan in one minute. I need three. And it looks like a duck.',
        'All the lanterns on the square are mine. If one of them hums, tell me.',
      ],
    },
  ],
  swap: [
    {
      name: 'Yara',
      trade: 'Swap shop of the towers',
      look: 'woman',
      welcome:
        'Hi! Bring something, take something. And if you have nothing with you, bring it next time.',
      asleep: [
        'Everybody looks for blankets, and everybody has brought one. So in the end nobody was cold.',
        'I mend by the window as long as there is light. Then I mend by feel.',
        'That coat has had seven owners. It knows more about this quarter than I do.',
      ],
      awake: [
        'Colours! They all want colours now. I have not a single grey thing left.',
        'This dress has danced at three weddings. It is ready for a fourth.',
        'There is a letter in some of the pockets. The owners write what they have lived through in it.',
        'Try the hat! No. The other one. Oh yes. That hat has waited for you.',
      ],
    },
    {
      name: 'Fiete',
      trade: 'Swap shop at the market',
      look: 'man',
      after: 'tram',
      welcome:
        "Good to see you! Look around. What you need is here, you just don't know yet what it is.",
      asleep: [
        'Without the trams nothing comes in, so I have arranged everything by colour. Twice.',
        'Somebody has swapped a lamp for a candle. A good trade, as things are.',
        "The piano arrived here on a cargo bicycle. Don't ask. It was a Tuesday.",
      ],
      awake: [
        'This morning: a tent for a teapot, the teapot for skates, and the skates for a very good story.',
        'Nobody buys a drill for one hole. It hangs there, take it, bring it back. That is the whole idea.',
        'The shoes in the window have walked round the bay and back. They are just broken in.',
        'At the end of the day there is always one thing too many, and nobody knows whose it is.',
      ],
    },
  ],
  print: [
    {
      name: 'Klara',
      trade: 'Print shop of the old centre',
      look: 'woman',
      old: true,
      welcome: "Come in, but don't lean on anything. Everything in here is black for a reason.",
      asleep: [
        'The press has a crank, so the paper still comes out. There is only a little good news in it.',
        'I set the letters by touch. The e lies in the biggest box, it is needed everywhere.',
        'The front page is empty since the lights went out. I keep the space for something nice.',
      ],
      awake: [
        'Extra! Extra! The flowers bloom again! I had to print it four times, everybody wanted one.',
        'The posters on the line are for the feast. The ink is from walnuts, it needs a night to dry.',
        'This press is older than all the towers. It has outlived three kinds of screens.',
        'Look at your fingers. Now you are one of us.',
      ],
    },
    {
      name: 'Mateo',
      trade: 'Print shop at the canals',
      look: 'man',
      after: 'water',
      welcome:
        'Hello! If you are looking for a word, we have all of them. They are just not in order yet.',
      asleep: [
        'No boats, so nobody takes the papers to the other side. I read them to the ducks.',
        'I carve pictures into old floorboards. That one is the canal, when it still had waves.',
        'Paper likes it dry and dark. At least somebody is happy here at the moment.',
      ],
      awake: [
        'The ferry takes two bundles at seven. By eight the whole canal knows what I dreamed.',
        'One board for each colour, one after the other. If I am off by a hair, the heron has two beaks.',
        'We make the paper from reeds and old shirts. That is why it feels like Sunday.',
        'The map of the quarter is by me. The sea monster in the canal is by my daughter.',
      ],
    },
  ],
  radio: [
    {
      name: 'Kofi',
      trade: 'Radio of the old centre',
      look: 'man',
      welcome: 'Shh! No, come in, we are not on the air. We just whisper out of habit.',
      asleep: [
        'I speak into the microphone every evening. Perhaps somebody hears it. Good evening, somebody!',
        'The transmitter sleeps, so we open the window and play the records loudly.',
        'I know the silence between two songs. This one has been too long.',
      ],
      awake: [
        'We are on the air! The first song was for whoever woke up the flowers. I hope they heard it.',
        'Four thousand records, all from attics. Pick one, but be ready to say why.',
        'At six I read out who is looking for what. By seven they have found it.',
        'The weather comes from the wetlands. Somebody there looks out of the window and phones us.',
      ],
    },
    {
      name: 'Samira',
      trade: 'Radio at the eastern gate',
      look: 'woman',
      after: 'tram',
      welcome: 'You are just in time, I need a second opinion. Louder, or much louder?',
      asleep: [
        'We rehearse without power. Three guitars, a bucket, and my aunt.',
        'The red lamp over the door means that we are on the air. It has been dark for so long.',
        'I record the quiet on old tapes. One day people will want to know how it sounded.',
      ],
      awake: [
        'The red lamp is on! Say something. Anything. Now the whole coast knows your voice.',
        'The first tram of the morning is our jingle. I stood on the platform with a microphone for a week.',
        'The foam on the wall is made of mushrooms. It eats every echo, and it is very polite.',
        "The night show belongs to those who can't sleep. There are more of them than you think.",
      ],
    },
  ],
  toys: [
    {
      name: 'Otto',
      trade: 'Toy maker at the market',
      look: 'man',
      old: true,
      after: 'tram',
      welcome: 'Oh, a visitor! Are you here for a child, or are you honest?',
      asleep: [
        'The little railway does not run. I push it by hand when somebody small comes in.',
        'I paint faces at the moment. They all come out a little worried. I will do them again.',
        'Wood, string and a bit of wax. A toy never needed more, not even in the dark.',
      ],
      awake: [
        'The little railway runs again, and since then nobody does any work here. It just stopped, so that we can.',
        'That bear is older than I am. He comes for a new ear every ten years.',
        'Everything in here can be repaired. That is the difference between a toy and a thing.',
        'I built the whole market once, one to forty-eight. The tomatoes were the hardest part.',
      ],
    },
    {
      name: 'Frieda',
      trade: 'Toy maker at the canals',
      look: 'woman',
      after: 'water',
      welcome:
        'Mind the marbles! Too late? It happens to everybody. Sit down until they have stopped rolling.',
      asleep: [
        'My boats lie on the shelf and wait for water. So do the children.',
        'I am building a whale that can clap its tail. At the moment it only nods.',
        "In the evening I put the animals to bed. Don't tell anybody. They are made of wood, after all.",
      ],
      awake: [
        'On Sunday we have the race of the small boats. Mine has never won. It is far too beautiful.',
        'The marble run goes once around the whole room. It took me a year, and it takes them a minute.',
        'Kites, ducks, dragons. Whatever can fly or swim is sold out. I mean, given away.',
        'The rocking horse has a saddle for grown-ups. You would not believe how often it is needed.',
      ],
    },
  ],
  grove: [
    {
      name: 'Nuria',
      trade: 'Cherry House',
      look: 'woman',
      welcome:
        'Welcome to Cherry House! The lift is straight ahead, and the bench is free for everybody.',
      asleep: [
        'The tree wanted to blossom on the night when the lights went out. It still waits, like all of us.',
        'Without the lift, people meet on the stairs. I have never heard so much gossip.',
        'There is post for a Juna here. Nobody has come for it, so I water it with looks.',
      ],
      awake: [
        'It blossoms! Forty floors came down to see it, one after another. I ran out of cups.',
        'Take the lift up to the garden. On clear days you can see where the sea ends.',
        'The petals fall on the letters. Some people think we do that on purpose.',
        'Two hundred and twelve people live here, and all of them have a key to the kitchen.',
      ],
    },
  ],
  spring: [
    {
      name: 'Basil',
      trade: 'Spring House',
      look: 'man',
      welcome:
        'Hello and welcome to Spring House. Put your hand into the water, everybody wants to.',
      asleep: [
        'The rain from the roof still runs down here by itself. It is the one thing that never stopped.',
        'We carry the water up by hand now, floor by floor. Nobody has skipped a day.',
        'Listen to the fountain for a while. It has a better memory for good days than I have.',
      ],
      awake: [
        'Every drop runs through the house seven times: kitchen, bath, garden, and down here again.',
        'The gardens on the terraces have the first word when it rains. We get what they leave.',
        'Children throw wishes into the fountain, folded from paper. I dry them and keep them.',
        'If you go up, hold on at the top. The wind there has no manners.',
      ],
    },
  ],
  loom: [
    {
      name: 'Tamsin',
      trade: 'Weavers House',
      look: 'woman',
      old: true,
      welcome: 'Come in! Feel the cloth, that is what it is for. The lift waits at the back.',
      asleep: [
        'The big loom needs more hands than power. Sit down, if you have a minute and two hands.',
        'We weave in grey at the moment. It is a lovely grey, but still.',
        'The tapestry shows the city as it was. The corner on the left is not finished.',
      ],
      awake: [
        'We have dyed for three days without a break. Look at my fingers!',
        'The colours grow on the terraces. Red from madder, blue from woad, yellow from birch leaves.',
        'I have started on the corner that was missing. There is somebody with a seed bag in it.',
        'Every house of the quarter gives a thread to the tapestry. Yours can be next to mine.',
      ],
    },
  ],
};

/** The host of a house. The index counts the houses of the same kind. */
export function hostOf(kind: RoomKind | LobbyKind, index: number): Host {
  const all = HOSTS[kind];
  return all[index % all.length]!;
}

/** What the host of an open house says to the player. The number of talks so far picks the words. */
export function hostLine(
  { name, trade, welcome, awake, asleep, after }: Host,
  talks: number,
  /** How far the block has woken up, and which sites run. */
  bloom: number,
  sites: ReadonlySet<SiteId>,
): { title: string; words: string } {
  const lines = (after ? sites.has(after) : bloom > 0.5) ? awake : asleep;
  const words = talks === 0 ? welcome : lines[(talks - 1) % lines.length]!;
  return { title: `${name} · ${trade}`, words };
}
