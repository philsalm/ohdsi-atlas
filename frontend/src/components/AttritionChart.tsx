import ReactApexChart from 'react-apexcharts'
import type { AttritionRow } from '../types/api'

interface Props {
  attrition: AttritionRow[]
  baseCount: number
}

export default function AttritionChart({ attrition, baseCount }: Props) {
  const categories = ['Qualified (Base)', ...attrition.map(a => a.name)]
  const data = [baseCount, ...attrition.map(a => a.person_count)]

  const options = {
    chart: { type: 'bar' as const, toolbar: { show: false } },
    plotOptions: { bar: { horizontal: true, barHeight: '60%' } },
    dataLabels: { enabled: true, formatter: (v: number) => v.toLocaleString() },
    xaxis: {
      categories,
      labels: { formatter: (v: string) => Number(v).toLocaleString() },
    },
    colors: ['#1b3a6b'],
    tooltip: { y: { formatter: (v: number) => v.toLocaleString() + ' subjects' } },
  }

  return (
    <ReactApexChart
      type="bar"
      height={Math.max(200, (attrition.length + 1) * 50)}
      options={options}
      series={[{ name: 'Subjects', data }]}
    />
  )
}
