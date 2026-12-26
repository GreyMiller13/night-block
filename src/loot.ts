export type Container = 'crate' | 'barrel' | 'bin' | 'case' | 'vase' | 'cooler'
export type Food = 'apple' | 'banana' | 'sushi' | 'burger' | 'pizza' | 'chicken'

// Основной и светлый оттенки осколков.
export const containers:Record<Container,[string,string]>={
  crate: ['#9b4c32','#f3b457'],
  barrel:['#b22635','#ff6942'],
  bin:   ['#51658d','#bfdaeb'],
  case:  ['#353552','#e6a544'],
  vase:  ['#325bb5','#efedc9'],
  cooler:['#c1353b','#cee4ee'],
}

export const meals: Record<Food, { name: string; hp: number }> = {
  apple: { name: 'Яблоко', hp: 12 },
  banana: { name: 'Бананы', hp: 18 },
  sushi: { name: 'Суши', hp: 24 },
  burger: { name: 'Бургер', hp: 32 },
  pizza: { name: 'Пицца', hp: 42 },
  chicken: { name: 'Курица', hp: 60 },
}
