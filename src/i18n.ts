import type { Guard, HitReason } from './engine/rules.ts';
import type { OpponentId } from './ai/personas.ts';

export type Lang = 'en' | 'pt';

interface Texts {
  lead: string; learn: string; duel: string; options: string; back: string; resume: string; leave: string; again: string; next: string; opponents: string;
  paused: string; pause: string; sound: string; motion: string; tempo: string; tempoCalm: string; tempoFull: string; language: string; on: string; off: string; reset: string; resetAsk: string;
  you: string; partner: string; locked: string; beaten: string; begin: string; skip: string;
  guards: Record<Guard, string>;
  opp: Record<OpponentId, { name: string; idea: string; hint: string }>;
  won: string; lost: string; wonAll: string; wonAllText: string;
  pointYou: string; pointYouCounter: string; pointOpp: string; mutual: string; timeYou: string; timeOpp: string; timeNone: string;
  why: Record<HitReason, string>;
  fight: string;
  controls: [string, string][]; controlsTitle: string;
  lessons: { title: string; text: string; touch?: string; miss?: string }[];
  good: string; lessonOf: (a: number, b: number) => string; learned: string; learnedText: string;
  pad: { cut: string; parry: string; two: string; back: string; fwd: string; up: string; down: string };
  record: (w: number, l: number) => string;
}

export const TEXT: Record<Lang, Texts> = {
  en: {
    lead: 'A sword duel decided by distance, timing and reading. One clean cut is enough.',
    learn: 'Learn by playing', duel: 'Duel', options: 'Options', back: 'Back', resume: 'Continue', leave: 'Leave the duel', again: 'Duel again', next: 'Next opponent', opponents: 'Choose an opponent',
    paused: 'Paused', pause: 'Pause', sound: 'Sound', motion: 'Reduced motion', tempo: 'Tempo', tempoCalm: 'Calm', tempoFull: 'Full', language: 'Language', on: 'On', off: 'Off', reset: 'Erase progress', resetAsk: 'Press again to erase',
    you: 'You', partner: 'Partner', locked: 'Win the duel before this one first.', beaten: 'Defeated', begin: 'Begin the duel', skip: 'Skip this lesson',
    guards: { high: 'High', middle: 'Middle', low: 'Low', two: 'Two swords' },
    opp: {
      woodcutter: { name: 'The Woodcutter', idea: 'Always the high guard. Long, heavy cuts.', hint: 'The long cut is slow. Hold the high guard, wait, and parry.' },
      heron: { name: 'The Heron', idea: 'Waits just out of reach and uses your misses.', hint: 'Do not cut from far away. Step in deep, or let the Heron come.' },
      storm: { name: 'The Storm', idea: 'Pressure without rest. Many first cuts are false.', hint: 'Do not answer the first movement. The Storm tires quickly.' },
      mirror: { name: 'The Mirror', idea: 'Takes your guard and parries your cut.', hint: 'A cut that is easy to read will be parried. Feint, then cut.' },
      ferryman: { name: 'The Ferryman', idea: 'Two swords. Learns your habits.', hint: 'Do not repeat yourself. The second sword drops when composure ends.' },
    },
    won: 'You won the duel', lost: 'You lost the duel', wonAll: 'The river is quiet', wonAllText: 'You defeated all five opponents. The Ferryman puts down the oar and bows.',
    pointYou: 'Your cut.', pointYouCounter: 'Parry and counter. Your point.', pointOpp: 'You were cut.', mutual: 'Both were cut. Nobody scores.', timeYou: 'The incense burned out. You held more ground.', timeOpp: 'The incense burned out. Your opponent held more ground.', timeNone: 'The incense burned out. The ground was equal.',
    why: {
      waiting: 'You did not answer the cut.', parryEarly: 'You parried too early.', parryLate: 'You parried too late.', cutting: 'You cut at the same time, but slower.',
      recovering: 'You were still open after your own cut.', guard: 'You were changing guard.', stepping: 'You were stepping inside the reach.', staggered: 'Your cut was parried, and the counter came.',
    },
    fight: 'Begin',
    controlsTitle: 'Controls',
    controls: [['← →', 'Step away, step in'], ['↑ ↓', 'Raise or lower the guard'], ['J or Space', 'Cut'], ['K', 'Parry'], ['L', 'Two swords'], ['Esc', 'Pause']],
    lessons: [
      { title: 'Distance', text: 'The coloured stroke on the ground is your reach. Step in with → until it touches your partner.', touch: 'The coloured stroke on the ground is your reach. Step in until it touches your partner.' },
      { title: 'The cut', text: 'Now cut with J. The cut takes time, so be sure of the distance first.', touch: 'Now press Cut. The cut takes time, so be sure of the distance first.', miss: 'Too far away. Step in until the stroke becomes bold, then cut.' },
      { title: 'Make it miss', text: 'Your partner will cut from the edge of the reach. Step back with ← when the sword moves. Then step in and cut.', touch: 'Your partner will cut from the edge of the reach. Step back when the sword moves. Then step in and cut.', miss: 'Step back as soon as the sword rises. After the miss, go in at once.' },
      { title: 'Guards', text: 'Your partner will change guard. Take the same guard with ↑ and ↓. Do it three times.', touch: 'Your partner will change guard. Take the same guard with the two guard buttons. Do it three times.' },
      { title: 'Parry and counter', text: 'Hold the same guard. Press K when the rings meet, then cut at once with J. Do it twice.', touch: 'Hold the same guard. Press Parry when the rings meet, then press Cut at once. Do it twice.', miss: 'Same guard first. Then parry when the rings meet. A parry in another guard only pushes you back.' },
      { title: 'The feint', text: 'This partner parries every cut. Start a cut with J, change guard at once with ↑ or ↓, and cut again.', touch: 'This partner parries every cut. Start a cut, change guard at once, and cut again.', miss: 'Change guard early, while the sword still goes up. Then cut again.' },
      { title: 'Composure', text: 'The stroke below your name is composure. You are shaken: your cut is slow. Stand still until the stroke passes the middle.' },
      { title: 'Two swords', text: 'Take the second sword with L. It parries every guard, but it eats composure. Parry two cuts with K.', touch: 'Take the second sword. It parries every guard, but it eats composure. Parry two cuts.', miss: 'Hold two swords, and parry when the rings meet.' },
    ],
    good: 'Good', lessonOf: (a, b) => `Lesson ${a} of ${b}`, learned: 'You know enough', learnedText: 'The rest is practice. The Woodcutter waits in the snow.',
    pad: { cut: 'Cut', parry: 'Parry', two: 'Two swords', back: 'Step back', fwd: 'Step in', up: 'Raise guard', down: 'Lower guard' },
    record: (w, l) => `${w} to ${l}`,
  },
  pt: {
    lead: 'Um duelo de espadas decidido por distância, tempo e leitura. Um corte limpo basta.',
    learn: 'Aprender jogando', duel: 'Duelar', options: 'Opções', back: 'Voltar', resume: 'Continuar', leave: 'Sair do duelo', again: 'Duelar de novo', next: 'Próximo oponente', opponents: 'Escolha um oponente',
    paused: 'Pausa', pause: 'Pausar', sound: 'Som', motion: 'Menos movimento', tempo: 'Ritmo', tempoCalm: 'Calmo', tempoFull: 'Pleno', language: 'Idioma', on: 'Ligado', off: 'Desligado', reset: 'Apagar progresso', resetAsk: 'Pressione de novo para apagar',
    you: 'Você', partner: 'Parceiro', locked: 'Vença antes o duelo anterior.', beaten: 'Vencido', begin: 'Começar o duelo', skip: 'Pular esta lição',
    guards: { high: 'Alta', middle: 'Média', low: 'Baixa', two: 'Duas espadas' },
    opp: {
      woodcutter: { name: 'O Lenhador', idea: 'Sempre na guarda alta. Cortes longos e pesados.', hint: 'O corte longo é lento. Fique na guarda alta, espere e apare.' },
      heron: { name: 'A Garça', idea: 'Espera fora do alcance e aproveita os seus erros.', hint: 'Não corte de longe. Entre fundo ou deixe a Garça vir.' },
      storm: { name: 'A Tempestade', idea: 'Pressão sem descanso. Muitos primeiros cortes são falsos.', hint: 'Não responda ao primeiro movimento. A Tempestade se cansa rápido.' },
      mirror: { name: 'O Espelho', idea: 'Copia a sua guarda e apara o seu corte.', hint: 'Um corte fácil de ler será aparado. Finte e depois corte.' },
      ferryman: { name: 'O Barqueiro', idea: 'Duas espadas. Aprende os seus hábitos.', hint: 'Não se repita. A segunda espada cai quando a serenidade acaba.' },
    },
    won: 'Você venceu o duelo', lost: 'Você perdeu o duelo', wonAll: 'O rio está quieto', wonAllText: 'Você venceu os cinco oponentes. O Barqueiro larga o remo e se curva.',
    pointYou: 'Corte seu.', pointYouCounter: 'Defesa e contra-ataque. Ponto seu.', pointOpp: 'Você foi cortado.', mutual: 'Os dois foram cortados. Ninguém pontua.', timeYou: 'O incenso acabou. Você manteve mais terreno.', timeOpp: 'O incenso acabou. O oponente manteve mais terreno.', timeNone: 'O incenso acabou. O terreno ficou igual.',
    why: {
      waiting: 'Você não respondeu ao corte.', parryEarly: 'Você aparou cedo demais.', parryLate: 'Você aparou tarde demais.', cutting: 'Você cortou ao mesmo tempo, mas chegou depois.',
      recovering: 'Você ainda estava aberto depois do seu corte.', guard: 'Você estava trocando de guarda.', stepping: 'Você estava dando um passo dentro do alcance.', staggered: 'Seu corte foi aparado e veio o contra-ataque.',
    },
    fight: 'Comecem',
    controlsTitle: 'Controles',
    controls: [['← →', 'Recuar, avançar'], ['↑ ↓', 'Subir ou baixar a guarda'], ['J ou Espaço', 'Cortar'], ['K', 'Aparar'], ['L', 'Duas espadas'], ['Esc', 'Pausar']],
    lessons: [
      { title: 'Distância', text: 'O traço colorido no chão é o seu alcance. Avance com → até ele tocar o parceiro.', touch: 'O traço colorido no chão é o seu alcance. Avance até ele tocar o parceiro.' },
      { title: 'O corte', text: 'Agora corte com J. O corte leva tempo, então acerte a distância antes.', touch: 'Agora toque em Cortar. O corte leva tempo, então acerte a distância antes.', miss: 'Longe demais. Avance até o traço ficar forte e então corte.' },
      { title: 'Faça errar', text: 'O parceiro vai cortar no limite do alcance. Recue com ← quando a espada se mover. Depois avance e corte.', touch: 'O parceiro vai cortar no limite do alcance. Recue quando a espada se mover. Depois avance e corte.', miss: 'Recue assim que a espada subir. Depois do erro, entre na hora.' },
      { title: 'Guardas', text: 'O parceiro vai trocar de guarda. Fique na mesma guarda com ↑ e ↓. Faça isso três vezes.', touch: 'O parceiro vai trocar de guarda. Fique na mesma guarda com os dois botões de guarda. Faça isso três vezes.' },
      { title: 'Aparar e contra-atacar', text: 'Fique na mesma guarda. Aperte K quando os anéis se encontrarem e corte na hora com J. Faça isso duas vezes.', touch: 'Fique na mesma guarda. Toque em Aparar quando os anéis se encontrarem e em Cortar logo depois. Faça isso duas vezes.', miss: 'Primeiro a mesma guarda. Depois apare quando os anéis se encontrarem. Em outra guarda, a defesa só empurra você.' },
      { title: 'A finta', text: 'Este parceiro apara todos os cortes. Comece um corte com J, troque logo de guarda com ↑ ou ↓ e corte de novo.', touch: 'Este parceiro apara todos os cortes. Comece um corte, troque logo de guarda e corte de novo.', miss: 'Troque de guarda cedo, enquanto a espada ainda sobe. Depois corte de novo.' },
      { title: 'Serenidade', text: 'O traço abaixo do seu nome é a serenidade. Você está abalado: seu corte fica lento. Fique parado até o traço passar do meio.' },
      { title: 'Duas espadas', text: 'Pegue a segunda espada com L. Ela apara todas as guardas, mas gasta serenidade. Apare dois cortes com K.', touch: 'Pegue a segunda espada. Ela apara todas as guardas, mas gasta serenidade. Apare dois cortes.', miss: 'Fique com as duas espadas e apare quando os anéis se encontrarem.' },
    ],
    good: 'Isso', lessonOf: (a, b) => `Lição ${a} de ${b}`, learned: 'Você já sabe o bastante', learnedText: 'O resto é prática. O Lenhador espera na neve.',
    pad: { cut: 'Cortar', parry: 'Aparar', two: 'Duas espadas', back: 'Recuar', fwd: 'Avançar', up: 'Subir guarda', down: 'Baixar guarda' },
    record: (w, l) => `${w} a ${l}`,
  },
};
