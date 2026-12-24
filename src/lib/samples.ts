export interface Sample {
  id: string;
  title: string;
  category: string;
  categoryLabel: string;
  url: string; // high-resolution source, degraded in-app to simulate phone zoom
  credit: string;
  creditUrl: string;
  note: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "heron",
    title: "Grey heron — feather detail",
    category: "birds",
    categoryLabel: "Birds",
    url: "https://images.pexels.com/photos/14898826/pexels-photo-14898826.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "Jenő Medgyesi",
    creditUrl: "https://www.pexels.com/@jeno-medgyesi-273406",
    note: "Feathers, beak edge and eye detail at distance.",
  },
  {
    id: "fox",
    title: "Red fox — fur texture",
    category: "animals",
    categoryLabel: "Animals",
    url: "https://images.pexels.com/photos/35578245/pexels-photo-35578245.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "Diego Minella",
    creditUrl: "https://www.pexels.com/@diego-minella-706213877",
    note: "Fur grain and low-light grain reduction.",
  },
  {
    id: "city",
    title: "Frankfurt skyline — buildings",
    category: "buildings",
    categoryLabel: "Buildings",
    url: "https://images.pexels.com/photos/25524355/pexels-photo-25524355.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "Alina ChernII",
    creditUrl: "https://www.pexels.com/@alina-chernii-682289345",
    note: "Window grids and vertical edges without halo.",
  },
  {
    id: "forest",
    title: "Autumn forest — foliage",
    category: "trees",
    categoryLabel: "Trees & foliage",
    url: "https://images.pexels.com/photos/40984290/pexels-photo-40984290.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "sanynjez gao",
    creditUrl: "https://www.pexels.com/@sanynjez-gao-2161888371",
    note: "Dense leaves and dappled light texture.",
  },
  {
    id: "mountain",
    title: "Pine mountains — landscape",
    category: "landscape",
    categoryLabel: "Landscapes",
    url: "https://images.pexels.com/photos/14221975/pexels-photo-14221975.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "Ayşegül Aytören",
    creditUrl: "https://www.pexels.com/@aysegul-aytoren-46790226",
    note: "Distant peaks and forest massing.",
  },
  {
    id: "car",
    title: "Classic Impala — vehicle",
    category: "vehicles",
    categoryLabel: "Vehicles",
    url: "https://images.pexels.com/photos/19931947/pexels-photo-19931947.jpeg?auto=compress&cs=tinysrgb&fit=crop&w=1600&h=1067",
    credit: "João Saplak",
    creditUrl: "https://www.pexels.com/@saplak",
    note: "Paint, chrome and wheel detail.",
  },
];
