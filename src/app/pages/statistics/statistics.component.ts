import { Component, OnInit, ViewChild } from '@angular/core';
import { ChartConfiguration, ChartOptions } from 'chart.js';
import { BaseChartDirective, NgChartsModule } from 'ng2-charts';
import { ApiService } from '../../services/api.service';
import { Product } from '../../models/product.model';
import { KPITrend } from '../../models/kpi.model';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [FormsModule, CommonModule, NgChartsModule],
  templateUrl: './statistics.component.html',
  styleUrls: ['./statistics.component.scss']
})
export class StatisticsComponent implements OnInit {
  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;
  @ViewChild('trendsChart', { static: false }) trendsChart?: BaseChartDirective;
  profitReport: any[] = [];
  showProfitReport = false;
  products: Product[] = [];
  selectedProductId = 0;
  selectedProduct: Product | null = null;
  kpiTrends: KPITrend[] = [];
  periodStart: string = new Date(new Date().setMonth(new Date().getMonth() - 3)).toISOString().split('T')[0];
  periodEnd: string = new Date().toISOString().split('T')[0];

  today = new Date();
  reportData: { date: string; customMarkup: number; finalPrice: number }[] = [];

  // График динамики наценки
  markupChartData: ChartConfiguration<'bar'>['data'] = {
    labels: [],
    datasets: [{
      label: 'Наценка (%)',
      data: [],
      backgroundColor: '#8a2be2'
    }]
  };

  markupChartOptions: ChartOptions<'bar'> = {
    responsive: true,
    plugins: {
      legend: { display: true },
      title: { display: true, text: 'Динамика наценки по продукту' }
    },
    scales: {
      y: { beginAtZero: true }
    }
  };

  // График трендов KPI
  trendsChartData: ChartConfiguration<'line'>['data'] = {
    labels: [],
    datasets: [
      {
        label: 'Уровень наценки (%)',
        data: [],
        borderColor: '#007bff',
        backgroundColor: 'rgba(0, 123, 255, 0.1)',
        tension: 0.4
      },
      {
        label: 'Валовая маржа (%)',
        data: [],
        borderColor: '#28a745',
        backgroundColor: 'rgba(40, 167, 69, 0.1)',
        tension: 0.4
      },
      {
        label: 'Рентабельность (%)',
        data: [],
        borderColor: '#ffc107',
        backgroundColor: 'rgba(255, 193, 7, 0.1)',
        tension: 0.4
      }
    ]
  };

  trendsChartOptions: ChartOptions<'line'> = {
    responsive: true,
    plugins: {
      legend: { display: true },
      title: { display: true, text: 'Динамика KPI показателей' }
    },
    scales: {
      y: { 
        beginAtZero: true,
        title: {
          display: true,
          text: 'Валовая маржа и Рентабельность (%)'
        }
      },
      y1: {
        type: 'linear',
        position: 'right',
        beginAtZero: true,
        title: {
          display: true,
          text: 'Уровень наценки (%)'
        },
        grid: {
          drawOnChartArea: false
        }
      }
    }
  };

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.api.getProducts().subscribe(products => {
      this.products = products;
      if (products.length > 0) {
        this.selectedProductId = products[0].id;
        this.selectedProduct = products[0];
        this.loadMarkupChart();
      }
    });
    this.loadKPITrends();
    this.loadProfitReport();
  }

  loadMarkupChart() {
    if (!this.selectedProductId || this.selectedProductId === 0) {
      console.warn('Не выбран продукт для графика наценки');
      return;
    }
    
    this.selectedProduct = this.products.find(p => p.id === this.selectedProductId) || null;
    this.api.getProductPriceHistory(this.selectedProductId).subscribe({
      next: (data) => {
        console.log('Price History данные с сервера:', data);
        
        if (!data || data.length === 0) {
          console.warn('Нет данных для отображения графика наценки');
          this.markupChartData = {
            labels: [],
            datasets: [{
              label: 'Наценка (%)',
              data: [],
              backgroundColor: '#8a2be2'
            }]
          };
          this.reportData = [];
          setTimeout(() => this.chart?.update('none'), 100);
          return;
        }

        // Создаем новый объект данных для принудительного обновления графика
        this.markupChartData = {
          labels: data.map(d => d.date),
          datasets: [{
            label: 'Наценка (%)',
            data: data.map(d => Number(d.customMarkup) || 0),
            backgroundColor: '#8a2be2'
          }]
        };

      this.reportData = data.map(d => ({
        date: d.date,
        customMarkup: d.customMarkup,
        finalPrice: d.price
      }));

        console.log('Обработанные данные для графика наценки:', {
          labels: this.markupChartData.labels,
          data: this.markupChartData.datasets[0].data
        });

        setTimeout(() => this.chart?.update('none'), 100);
      },
      error: (error) => {
        console.error('Ошибка загрузки истории цен:', error);
      }
    });
  }

  loadKPITrends(): void {
    this.api.getKPITrends(this.periodStart, this.periodEnd).subscribe(data => {
      console.log('KPI Trends данные с сервера:', data);
      this.kpiTrends = data;
      
      if (!data || data.length === 0) {
        console.warn('Нет данных для отображения графика KPI');
        this.trendsChartData = {
          ...this.trendsChartData,
          labels: [],
          datasets: [
            { ...this.trendsChartData.datasets[0], data: [] },
            { ...this.trendsChartData.datasets[1], data: [] },
            { ...this.trendsChartData.datasets[2], data: [] }
          ]
        };
        setTimeout(() => {
          if (this.trendsChart && this.trendsChart.chart) {
            this.trendsChart.chart.update('none');
          }
        }, 0);
        return;
      }

      // Преобразуем данные, проверяя на null/undefined и конвертируя в числа
      const unData = data.map(t => t.un != null ? Number(t.un) : null);
      const grossMarginData = data.map(t => t.grossMargin != null ? Number(t.grossMargin) : null);
      const profitabilityData = data.map(t => t.profitability != null ? Number(t.profitability) : null);

      console.log('Обработанные данные для графика:', {
        labels: data.map(t => t.date),
        un: unData,
        grossMargin: grossMarginData,
        profitability: profitabilityData
      });

      // Фильтруем аномально большие значения наценки (больше 1000% - явно ошибка)
      const filteredUnData = unData.map(val => val != null && val > 1000 ? null : val);
      
      // Обновляем данные графика - создаем полностью новый объект для принудительного обновления
      this.trendsChartData = {
        labels: data.map(t => t.date),
        datasets: [
          {
            label: 'Уровень наценки (%)',
            data: filteredUnData,
            borderColor: '#007bff',
            backgroundColor: 'rgba(0, 123, 255, 0.1)',
            tension: 0.4,
            fill: false,
            yAxisID: 'y1' // Используем правую ось Y для наценки
          },
          {
            label: 'Валовая маржа (%)',
            data: grossMarginData,
            borderColor: '#28a745',
            backgroundColor: 'rgba(40, 167, 69, 0.1)',
            tension: 0.4,
            fill: false,
            yAxisID: 'y' // Используем левую ось Y для маржи и рентабельности
          },
          {
            label: 'Рентабельность (%)',
            data: profitabilityData,
            borderColor: '#ffc107',
            backgroundColor: 'rgba(255, 193, 7, 0.1)',
            tension: 0.4,
            fill: false,
            yAxisID: 'y' // Используем левую ось Y для маржи и рентабельности
          }
        ]
      };

      // Принудительно обновляем график trends
      setTimeout(() => {
        if (this.trendsChart && this.trendsChart.chart) {
          this.trendsChart.chart.update('none'); // 'none' для мгновенного обновления без анимации
        }
      }, 100);
    }, error => {
      console.error('Ошибка загрузки KPI trends:', error);
    });
  }

  loadProfitReport() {
    this.api.getProfitabilityReport().subscribe(data => {
      this.profitReport = data;
      this.showProfitReport = true;
    });
  }

  onPeriodChange(): void {
    this.loadKPITrends();
  }

  exportToExcel(type: string): void {
    this.api.exportReportToExcel(type, this.periodStart, this.periodEnd).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `report_${type}_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        console.error('Ошибка экспорта:', error);
        alert('Ошибка при экспорте отчета');
      }
    });
  }

  exportToPDF(type: string): void {
    // Получаем userId из localStorage
    const userStr = localStorage.getItem('user');
    let userId: number | undefined;
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        userId = user.id;
      } catch (e) {
        console.error('Ошибка парсинга user из localStorage:', e);
      }
    }
    
    this.api.exportReportToPDF(type, this.periodStart, this.periodEnd, userId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `report_${type}_${new Date().toISOString().split('T')[0]}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      },
      error: (error) => {
        console.error('Ошибка экспорта PDF:', error);
        alert('Ошибка при экспорте PDF отчета');
      }
    });
  }

  printReport() {
    const printContents = document.getElementById('print-area')?.innerHTML;
    const originalContents = document.body.innerHTML;
  
    if (printContents) {
      document.body.innerHTML = printContents;
      window.print();
      document.body.innerHTML = originalContents;
      window.location.reload();
    }
  }

  // Прогнозирование (линейная регрессия)
  predictNextPeriod(): { un: number; grossMargin: number; profitability: number } {
    if (this.kpiTrends.length < 2) {
      return { un: 0, grossMargin: 0, profitability: 0 };
    }

    const n = this.kpiTrends.length;
    
    // Фильтруем аномальные значения (>1000% для наценки)
    let lastUn = this.kpiTrends[n - 1].un;
    let prevUn = this.kpiTrends[n - 2].un;
    
    // Если последнее значение аномально большое, используем среднее из последних нормальных значений
    if (lastUn > 1000 || lastUn < 0) {
      const normalValues = this.kpiTrends
        .map(t => t.un)
        .filter(v => v != null && v > 0 && v <= 1000)
        .slice(-5); // Берем последние 5 нормальных значений
      if (normalValues.length > 0) {
        lastUn = normalValues[normalValues.length - 1];
        prevUn = normalValues.length > 1 ? normalValues[normalValues.length - 2] : lastUn;
      } else {
        // Если нет нормальных значений, используем среднее из всех
        const avgUn = this.kpiTrends
          .map(t => t.un)
          .filter(v => v != null && v > 0 && v <= 1000)
          .reduce((sum, v, i, arr) => sum + v / arr.length, 0);
        lastUn = avgUn || 0;
        prevUn = avgUn || 0;
      }
    }
    
    const predictedUn = lastUn + (lastUn - prevUn);

    const lastGrossMargin = this.kpiTrends[n - 1].grossMargin;
    const prevGrossMargin = this.kpiTrends[n - 2].grossMargin;
    const predictedGrossMargin = lastGrossMargin + (lastGrossMargin - prevGrossMargin);

    const lastProfitability = this.kpiTrends[n - 1].profitability;
    const prevProfitability = this.kpiTrends[n - 2].profitability;
    const predictedProfitability = lastProfitability + (lastProfitability - prevProfitability);

    return {
      un: Math.max(0, Math.min(1000, predictedUn)), // Ограничиваем максимум 1000%
      grossMargin: Math.max(0, predictedGrossMargin),
      profitability: Math.max(0, predictedProfitability)
    };
  }
  
  // Получить текущие средние значения KPI
  getCurrentKPI(): { un: number; grossMargin: number; profitability: number } {
    if (!this.kpiTrends || this.kpiTrends.length === 0) {
      return { un: 0, grossMargin: 0, profitability: 0 };
    }
    
    // Фильтруем аномальные значения для наценки
    const normalUnValues = this.kpiTrends
      .map(t => t.un)
      .filter(v => v != null && v > 0 && v <= 1000);
    
    const avgUn = normalUnValues.length > 0
      ? normalUnValues.reduce((sum, v) => sum + v, 0) / normalUnValues.length
      : 0;
    
    const avgGrossMargin = this.kpiTrends
      .map(t => t.grossMargin)
      .filter(v => v != null)
      .reduce((sum, v, i, arr) => sum + v / arr.length, 0);
    
    const avgProfitability = this.kpiTrends
      .map(t => t.profitability)
      .filter(v => v != null)
      .reduce((sum, v, i, arr) => sum + v / arr.length, 0);
    
    return {
      un: avgUn,
      grossMargin: avgGrossMargin,
      profitability: avgProfitability
    };
  }
}
