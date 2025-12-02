import { getCityImageUrl, getAttractionImageUrl } from './imageHelper';

interface Activity {
  id: string;
  time: string;
  title: string;
  description?: string;
  type: 'arrival' | 'hotel' | 'meal' | 'attraction' | 'activity' | 'transport';
  location?: string;
  image?: string;
  tags?: string[];
}

interface DaySchedule {
  day: number;
  date: string;
  city: string;
  activities: Activity[];
}

interface DestinationStop {
  city: string;
  country: string;
  dates: string;
  description: string;
  highlights: string[];
  image?: string;
}

export function parseMarkdownItinerary(markdown: string, duration: number): {
  destinations: DestinationStop[];
  schedule: DaySchedule[];
} {
  const destinations: DestinationStop[] = [];
  const schedule: DaySchedule[] = [];

  const lines = markdown.split('\n');
  let currentDay: DaySchedule | null = null;
  let currentCity = '';
  let destinationDesc = '';
  let destinationHighlights: string[] = [];

  console.log('Starting to parse markdown, total lines:', lines.length);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // Enhanced day matching - supports multiple formats
    // Examples: 第1天, 第一天, ### 第1天, Day 1, D1, **第1天**
    const dayMatch = line.match(/^(?:#+\s*)?(?:\*\*)?第?\s*([一二三四五六七八九十\d]+)\s*天(?:\*\*)?(?:[：:：\s]*(.+))?$/i) ||
                     line.match(/^(?:#+\s*)?(?:\*\*)?Day\s*(\d+)(?:\*\*)?(?:[：:：\s]*(.+))?$/i) ||
                     line.match(/^(?:#+\s*)?(?:\*\*)?D\s*(\d+)(?:\*\*)?(?:[：:：\s]*(.+))?$/i);

    if (dayMatch) {
      console.log('Found day match:', line);

      // Convert Chinese numbers to digits
      let dayNumStr = dayMatch[1];
      const chineseNumbers: { [key: string]: number } = {
        '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
        '六': 6, '七': 7, '八': 8, '九': 9, '十': 10
      };
      const dayNum = chineseNumbers[dayNumStr] || parseInt(dayNumStr);

      const dayTitle = dayMatch[2]?.trim() || '';
      const cityMatch = dayTitle.match(/([^（(：:]+)/);
      let newCity = cityMatch ? cityMatch[1].trim() : '';

      if (!newCity) {
        for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
          const nextLine = lines[j].trim();
          const locationMatch = nextLine.match(/(?:城市|地点|位置)[：:：]\s*(.+)|^([^：:：\d]+?)(?:[：:：]|$)/);
          if (locationMatch) {
            newCity = (locationMatch[1] || locationMatch[2] || '').trim();
            if (newCity && newCity.length < 10) break;
          }
        }
      }

      if (!newCity) newCity = currentCity || '目的地';

      // Handle repeated headings for the same day: don't split into multiple days
      if (currentDay && currentDay.day === dayNum) {
        // Update city if present, keep activities on the same day
        currentCity = newCity || currentCity;
        currentDay.city = currentCity;
        console.log(`Repeated heading for day ${dayNum}, continue accumulating activities`);
        continue;
      }

      if (currentDay && currentDay.activities.length > 0) {
        schedule.push(currentDay);
        console.log(`Added day ${currentDay.day} to schedule with ${currentDay.activities.length} activities`);
      }

      // Save previous city as destination
      if (newCity && newCity !== currentCity && currentCity) {
        if (destinationDesc || destinationHighlights.length > 0) {
          destinations.push({
            city: currentCity,
            country: '中国',
            dates: `第 ${Math.max(1, schedule.length)} 天`,
            description: destinationDesc || `探索${currentCity}的魅力`,
            highlights: destinationHighlights.length > 0 ? destinationHighlights : ['精彩体验'],
            image: getCityImageUrl(currentCity),
          });
          console.log(`Added destination: ${currentCity}`);
        }
        destinationDesc = '';
        destinationHighlights = [];
      }

      currentCity = newCity;

      currentDay = {
        day: dayNum,
        date: `Day ${dayNum}`,
        city: newCity,
        activities: [],
      };
      console.log(`Started day ${dayNum} in ${newCity}`);
      continue;
    }

    // Parse activities if we're in a day
    if (currentDay) {
      // Enhanced time matching - supports multiple formats
      // Examples: 09:00, 9:00, 早上, 上午, 中午, 下午, 晚上, 09:00-10:00
      const timeMatch = line.match(/^[•\-*]?\s*(\d{1,2}[:：]\d{2}(?:\s*[-–—~～]\s*\d{1,2}[:：]\d{2})?|早上|上午|中午|下午|傍晚|晚上|晚|清晨|夜晚)\s*[：:：\-]?\s*(.+)/) ||
                       line.match(/^(\d{1,2}[:：]\d{2})\s+(.+)/) ||
                       line.match(/^[•\-*]\s*(.+)/);

      if (timeMatch) {
        let time = timeMatch[1] || '全天';
        let content = timeMatch[2] || timeMatch[1] || '';

        // If no time separator was found, treat the whole line as content
        if (!timeMatch[2] && !time.match(/\d|早|上|中|下|晚|清晨|夜/)) {
          content = time;
          time = '全天';
        }

        content = content.trim();

        // Skip empty content or very short content
        if (!content || content.length < 2) continue;

        // Clean up time format
        time = time.replace(/[:：]/g, ':').replace(/[-–—~～]/g, '-');

        // Determine activity type
        let activityType: Activity['type'] = 'activity';
        let tags: string[] = [];

        if (content.match(/抵达|到达|出发|机场|火车站|车站/)) {
          activityType = 'arrival';
          tags.push('交通');
        } else if (content.match(/入住|酒店|check[\s-]?in|住宿/i)) {
          activityType = 'hotel';
          tags.push('住宿');
        } else if (content.match(/早餐|午餐|晚餐|用餐|品尝|美食|小吃/)) {
          activityType = 'meal';
          tags.push('美食');
        } else if (content.match(/游览|参观|访问|探访|观光|打卡|景点/)) {
          activityType = 'attraction';
          tags.push('景点');
        } else if (content.match(/前往|乘坐|搭乘|交通/)) {
          activityType = 'transport';
          tags.push('交通');
        }

        // Generate image for attractions
        let activityImage: string | undefined;
        if (activityType === 'attraction') {
          activityImage = getAttractionImageUrl(content, currentCity);
        }

        const activity: Activity = {
          id: `${currentDay.day}-${currentDay.activities.length}`,
          time,
          title: content,
          type: activityType,
          tags,
          image: activityImage,
        };

        currentDay.activities.push(activity);
        console.log(`Added activity to day ${currentDay.day}: ${content}`);

        // Collect highlights for destinations
        if (activityType === 'attraction' || activityType === 'activity') {
          destinationHighlights.push(content.substring(0, 50));
        }
      } else if (line.length > 10 && !line.startsWith('#')) {
        // This might be a description
        if (!destinationDesc && line.length < 300) {
          destinationDesc = line;
        }
      }
    }
  }

  // Add the last day
  if (currentDay && currentDay.activities.length > 0) {
    schedule.push(currentDay);
    console.log(`Added final day ${currentDay.day} with ${currentDay.activities.length} activities`);
  }

  // Add the last city as destination
  if (currentCity && (destinationDesc || destinationHighlights.length > 0)) {
    destinations.push({
      city: currentCity,
      country: '中国',
      dates: `第 ${schedule.length} 天`,
      description: destinationDesc || `探索${currentCity}的魅力`,
      highlights: destinationHighlights.slice(0, 3),
      image: getCityImageUrl(currentCity),
    });
    console.log(`Added final destination: ${currentCity}`);
  }

  // If no destinations were parsed but we have schedule, create destinations from schedule
  if (destinations.length === 0 && schedule.length > 0) {
    console.log('No destinations found, extracting from schedule...');
    const cities = [...new Set(schedule.map(s => s.city))];
    cities.forEach((city, index) => {
      const cityDays = schedule.filter(s => s.city === city);
      const allActivities = cityDays.flatMap(d => d.activities);
      const highlights = allActivities
        .filter(a => a.type === 'attraction' || a.type === 'activity')
        .slice(0, 3)
        .map(a => a.title.substring(0, 50));

      destinations.push({
        city,
        country: '中国',
        dates: `第 ${cityDays[0]?.day} - ${cityDays[cityDays.length - 1]?.day} 天`,
        description: `探索${city}，体验当地特色文化和美食`,
        highlights: highlights.length > 0 ? highlights : ['精彩的旅行体验'],
        image: getCityImageUrl(city),
      });
    });
  }

  console.log('=== Parsing Complete ===');
  console.log('Total destinations:', destinations.length);
  console.log('Total schedule days:', schedule.length);
  console.log('Destinations:', destinations.map(d => d.city).join(', '));
  console.log('Schedule days:', schedule.map(d => `Day ${d.day}: ${d.activities.length} activities`).join(', '));

  return { destinations, schedule };
}
