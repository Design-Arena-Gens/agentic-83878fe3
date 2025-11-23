'use client';

import { useState, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';

interface DrawData {
  draw: number;
  numbers: number[];
}

interface AnalysisResult {
  totalDraws: number;
  numberFrequency: Map<number, number>;
  mostFrequent: Array<[number, number]>;
  leastFrequent: Array<[number, number]>;
  evenOddRatio: { even: number; odd: number };
  avgSum: number;
  patterns: Array<{ pattern: string; count: number; numbers: number[] }>;
  predictions: number[];
  consecutivePairs: Map<string, number>;
  hotNumbers: number[];
  coldNumbers: number[];
  sumDistribution: Map<number, number>;
}

export default function LotoAnalyzer() {
  const [data, setData] = useState<DrawData[]>([]);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [textData, setTextData] = useState('');
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const parseData = (text: string): DrawData[] => {
    const lines = text.trim().split('\n');
    const draws: DrawData[] = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Parse different formats
      const numbersMatch = trimmed.match(/\d+/g);
      if (numbersMatch) {
        const numbers = numbersMatch.map(n => parseInt(n));
        if (numbers.length >= 5) {
          draws.push({
            draw: draws.length + 1,
            numbers: numbers.slice(0, 6) // Take first 6 numbers
          });
        }
      }
    }

    return draws;
  };

  const analyzeData = useCallback((draws: DrawData[]): AnalysisResult => {
    const frequency = new Map<number, number>();
    let totalSum = 0;
    let evenCount = 0;
    let oddCount = 0;
    const sumDist = new Map<number, number>();
    const pairs = new Map<string, number>();

    // Calculate frequencies and statistics
    draws.forEach(draw => {
      const sum = draw.numbers.reduce((a, b) => a + b, 0);
      totalSum += sum;
      sumDist.set(sum, (sumDist.get(sum) || 0) + 1);

      draw.numbers.forEach((num, idx) => {
        frequency.set(num, (frequency.get(num) || 0) + 1);
        if (num % 2 === 0) evenCount++;
        else oddCount++;

        // Track consecutive pairs
        if (idx < draw.numbers.length - 1) {
          const pair = `${num}-${draw.numbers[idx + 1]}`;
          pairs.set(pair, (pairs.get(pair) || 0) + 1);
        }
      });
    });

    // Sort by frequency
    const sorted = Array.from(frequency.entries()).sort((a, b) => b[1] - a[1]);
    const mostFrequent = sorted.slice(0, 10);
    const leastFrequent = sorted.slice(-10).reverse();

    // Hot and cold numbers (last 20 draws)
    const recentDraws = draws.slice(-20);
    const recentFreq = new Map<number, number>();
    recentDraws.forEach(draw => {
      draw.numbers.forEach(num => {
        recentFreq.set(num, (recentFreq.get(num) || 0) + 1);
      });
    });
    const recentSorted = Array.from(recentFreq.entries()).sort((a, b) => b[1] - a[1]);
    const hotNumbers = recentSorted.slice(0, 6).map(([num]) => num);
    const coldNumbers = recentSorted.slice(-6).map(([num]) => num);

    // Find patterns
    const patterns: Array<{ pattern: string; count: number; numbers: number[] }> = [];
    const patternMap = new Map<string, number[][]>();

    draws.forEach(draw => {
      const sorted = [...draw.numbers].sort((a, b) => a - b);
      const gaps = [];
      for (let i = 1; i < sorted.length; i++) {
        gaps.push(sorted[i] - sorted[i - 1]);
      }
      const pattern = gaps.join('-');
      if (!patternMap.has(pattern)) {
        patternMap.set(pattern, []);
      }
      patternMap.get(pattern)!.push(sorted);
    });

    Array.from(patternMap.entries())
      .filter(([_, nums]) => nums.length > 1)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 5)
      .forEach(([pattern, nums]) => {
        patterns.push({
          pattern,
          count: nums.length,
          numbers: nums[nums.length - 1]
        });
      });

    // Generate predictions using multiple algorithms
    const predictions = new Set<number>();

    // Algorithm 1: Most frequent numbers
    mostFrequent.slice(0, 3).forEach(([num]) => predictions.add(num));

    // Algorithm 2: Hot numbers
    hotNumbers.slice(0, 2).forEach(num => predictions.add(num));

    // Algorithm 3: Numbers that haven't appeared recently
    const allNumbers = Array.from({ length: 49 }, (_, i) => i + 1);
    const recentNumbers = new Set(recentDraws.flatMap(d => d.numbers));
    const notRecent = allNumbers.filter(n => !recentNumbers.has(n));
    if (notRecent.length > 0) {
      predictions.add(notRecent[Math.floor(Math.random() * notRecent.length)]);
    }

    // Fill remaining slots with balanced selection
    while (predictions.size < 6) {
      const candidates = allNumbers.filter(n => !predictions.has(n));
      const weights = candidates.map(n => frequency.get(n) || 0);
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      let random = Math.random() * totalWeight;

      for (let i = 0; i < candidates.length; i++) {
        random -= weights[i];
        if (random <= 0) {
          predictions.add(candidates[i]);
          break;
        }
      }
    }

    return {
      totalDraws: draws.length,
      numberFrequency: frequency,
      mostFrequent,
      leastFrequent,
      evenOddRatio: { even: evenCount, odd: oddCount },
      avgSum: totalSum / draws.length,
      patterns,
      predictions: Array.from(predictions).sort((a, b) => a - b),
      consecutivePairs: pairs,
      hotNumbers,
      coldNumbers,
      sumDistribution: sumDist
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setTextData(text);
      try {
        const parsed = parseData(text);
        if (parsed.length === 0) {
          setError('لم يتم العثور على بيانات صالحة');
          return;
        }
        setData(parsed);
        setAnalysis(analyzeData(parsed));
        setError('');
      } catch (err) {
        setError('خطأ في تحليل البيانات');
      }
    };
    reader.readAsText(file);
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTextData(e.target.value);
  };

  const handleAnalyze = () => {
    try {
      const parsed = parseData(textData);
      if (parsed.length === 0) {
        setError('لم يتم العثور على بيانات صالحة. الرجاء إدخال الأرقام بشكل صحيح');
        return;
      }
      setData(parsed);
      setAnalysis(analyzeData(parsed));
      setError('');
    } catch (err) {
      setError('خطأ في تحليل البيانات');
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const text = event.target?.result as string;
        setTextData(text);
        try {
          const parsed = parseData(text);
          if (parsed.length === 0) {
            setError('لم يتم العثور على بيانات صالحة');
            return;
          }
          setData(parsed);
          setAnalysis(analyzeData(parsed));
          setError('');
        } catch (err) {
          setError('خطأ في تحليل البيانات');
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="container">
      <header className="header">
        <h1>🎰 محلل اللوتو الذكي</h1>
        <p>تحليل متقدم ودقيق لسحوبات اللوتو مع توقعات ذكية</p>
      </header>

      <div className="upload-section">
        <div
          className={`upload-area ${isDragging ? 'dragover' : ''}`}
          onClick={() => document.getElementById('fileInput')?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="upload-icon">📁</div>
          <h3>اسحب وأفلت ملف البيانات هنا</h3>
          <p>أو انقر لاختيار ملف (TXT, CSV)</p>
          <input
            id="fileInput"
            type="file"
            className="file-input"
            accept=".txt,.csv"
            onChange={handleFileUpload}
          />
        </div>

        <div className="textarea-container">
          <h3>أو الصق البيانات مباشرة:</h3>
          <p style={{ marginBottom: '10px', color: '#666' }}>
            مثال: 5 12 23 34 41 49 أو كل رقم في سطر منفصل
          </p>
          <textarea
            className="data-textarea"
            placeholder="5 12 23 34 41 49&#10;7 15 28 35 42 48&#10;..."
            value={textData}
            onChange={handleTextChange}
          />
          <button
            className="analyze-button"
            onClick={handleAnalyze}
            disabled={!textData.trim()}
          >
            🔍 تحليل البيانات
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}
      </div>

      {analysis && (
        <div className="results-section">
          <div className="card">
            <h2>📊 إحصائيات عامة</h2>
            <div className="stat-grid">
              <div className="stat-item">
                <span className="stat-label">عدد السحوبات</span>
                <span className="stat-value">{analysis.totalDraws}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">متوسط المجموع</span>
                <span className="stat-value">{analysis.avgSum.toFixed(1)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">الأرقام الزوجية</span>
                <span className="stat-value">{analysis.evenOddRatio.even}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">الأرقام الفردية</span>
                <span className="stat-value">{analysis.evenOddRatio.odd}</span>
              </div>
            </div>
          </div>

          <div className="card full-width">
            <h2>🎯 التوقعات الذكية للسحب القادم</h2>
            <div className="prediction-grid">
              {analysis.predictions.map(num => (
                <div key={num} className="prediction-number">{num}</div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>🔥 الأرقام الأكثر ظهوراً</h2>
            <div className="frequency-grid">
              {analysis.mostFrequent.map(([num, count]) => (
                <div key={num} className="number-box">
                  <span className="number">{num}</span>
                  <span className="count">{count}×</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>❄️ الأرقام الأقل ظهوراً</h2>
            <div className="frequency-grid">
              {analysis.leastFrequent.map(([num, count]) => (
                <div key={num} className="number-box" style={{ background: 'linear-gradient(135deg, #89f7fe 0%, #66a6ff 100%)' }}>
                  <span className="number">{num}</span>
                  <span className="count">{count}×</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>🔥 الأرقام الساخنة (آخر 20 سحب)</h2>
            <div className="frequency-grid">
              {analysis.hotNumbers.map(num => (
                <div key={num} className="number-box" style={{ background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)' }}>
                  <span className="number">{num}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>❄️ الأرقام الباردة (آخر 20 سحب)</h2>
            <div className="frequency-grid">
              {analysis.coldNumbers.map(num => (
                <div key={num} className="number-box" style={{ background: 'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)' }}>
                  <span className="number">{num}</span>
                </div>
              ))}
            </div>
          </div>

          {analysis.patterns.length > 0 && (
            <div className="card full-width">
              <h2>🎨 الأنماط المتكررة</h2>
              <div className="patterns-list">
                {analysis.patterns.map((pattern, idx) => (
                  <div key={idx} className="pattern-item">
                    <div className="pattern-numbers">
                      {pattern.numbers.join(' - ')}
                    </div>
                    <div className="pattern-info">
                      تكرر {pattern.count} مرة | النمط: {pattern.pattern}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card full-width">
            <h2>📈 رسم بياني لتكرار الأرقام</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analysis.mostFrequent.slice(0, 20).map(([num, count]) => ({ number: num, تكرار: count }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="number" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="تكرار" fill="#667eea" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card full-width">
            <h2>📊 توزيع مجموع الأرقام</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={Array.from(analysis.sumDistribution.entries())
                  .sort((a, b) => a[0] - b[0])
                  .map(([sum, count]) => ({ المجموع: sum, التكرار: count }))}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="المجموع" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="التكرار" stroke="#764ba2" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
