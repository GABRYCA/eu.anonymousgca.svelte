/**
 * lunedi commute data for the shared InsubriaDay component.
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
				nome: 'Corsa T.18',
				oraPartenza: '06:30',
				oraArrivo: '06:50',
				luogoPartenza: 'Intra',
				luogoArrivo: 'Laveno'
			},
			{
				type: TRENO,
				icona: 'train',
				nome: 'Trenord 2024',
				oraPartenza: '07:08',
				oraArrivo: '07:45',
				luogoPartenza: 'Laveno Mombello Lago',
				luogoArrivo: 'Varese Nord'
			},
			{
				type: AUTOBUS,
				icona: 'bus',
				nome: 'Linea C/RS',
				oraPartenza: '08:08',
				oraArrivo: '08:20',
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
