/**
 * mercoledi commute data for the shared InsubriaDay component.
 * Times are local wall-clock (HH:MM); place names shown under the times.
 */

const TRAGHETTO = 'traghetto';
const TRENO = 'treno';
const AUTOBUS = 'autobus';

export const viaggio = {
	andata: {
		normale: [
			{
				type: TRAGHETTO,
				icona: 'ship',
				colore: 'traghetto',
				nome: 'Corsa T.20',
				oraPartenza: '07:00',
				oraArrivo: '07:20',
				luogoPartenza: 'Intra',
				luogoArrivo: 'Laveno'
			},
			{
				type: TRENO,
				icona: 'train',
				nome: 'Trenord 26',
				oraPartenza: '07:38',
				oraArrivo: '08:15',
				luogoPartenza: 'Laveno Mombello Lago',
				luogoArrivo: 'Varese Nord'
			},
			{
				type: AUTOBUS,
				icona: 'bus',
				nome: 'Linea C/RS',
				oraPartenza: '08:28',
				oraArrivo: '08:40',
				luogoPartenza: 'Morosini (FS/FNM)',
				luogoArrivo: 'Monte Generoso, 71 (ASL)'
			}
		],
		anticipatario: [
			{
				type: TRAGHETTO,
				icona: 'ship',
				nome: 'Corsa T.44',
				oraPartenza: '11:00',
				oraArrivo: '11:20',
				luogoPartenza: 'Intra',
				luogoArrivo: 'Laveno'
			},
			{
				type: TRENO,
				icona: 'train',
				nome: 'Trenord 44',
				oraPartenza: '11:38',
				oraArrivo: '12:15',
				luogoPartenza: 'Laveno Mombello Lago',
				luogoArrivo: 'Varese Nord'
			},
			{
				type: AUTOBUS,
				icona: 'bus',
				nome: 'Linea C/RS',
				oraPartenza: '12:48',
				oraArrivo: '13:00',
				luogoPartenza: 'Morosini (FS/FNM)',
				luogoArrivo: 'Monte Generoso, 71 (ASL)'
			}
		]
	},
	ritorno: {
		normale: [
			{
				type: AUTOBUS,
				icona: 'bus',
				nome: 'Linea C/RS',
				oraPartenza: '13:06',
				oraArrivo: '13:18',
				luogoPartenza: 'Monte Generoso, 84 (ASL)',
				luogoArrivo: 'Maspero (Kennedy/FS/FNM)'
			},
			{
				type: TRENO,
				icona: 'train',
				nome: 'Trenord 41',
				oraPartenza: '13:47',
				oraArrivo: '14:23',
				luogoPartenza: 'Varese Nord',
				luogoArrivo: 'Laveno Mombello Lago'
			},
			{
				type: TRAGHETTO,
				icona: 'ship',
				nome: 'Corsa T.61',
				oraPartenza: '14:30',
				oraArrivo: '14:50',
				luogoPartenza: 'Laveno',
				luogoArrivo: 'Intra'
			}
		],
		anticipatario: [
			{
				type: AUTOBUS,
				icona: 'bus',
				nome: 'Linea C 3041',
				oraPartenza: '19:21',
				oraArrivo: '19:36',
				luogoPartenza: 'Monte Generoso, 84 (ASL)',
				luogoArrivo: 'Maspero (Kennedy/FS/FNM)'
			},
			{
				type: TRENO,
				icona: 'train',
				nome: 'Trenord 75',
				oraPartenza: '19:47',
				oraArrivo: '20:23',
				luogoPartenza: 'Varese Nord',
				luogoArrivo: 'Laveno Mombello Lago'
			},
			{
				type: TRAGHETTO,
				icona: 'ship',
				nome: 'Corsa T.97',
				oraPartenza: '20:30',
				oraArrivo: '20:50',
				luogoPartenza: 'Laveno',
				luogoArrivo: 'Intra'
			}
		]
	}
};
