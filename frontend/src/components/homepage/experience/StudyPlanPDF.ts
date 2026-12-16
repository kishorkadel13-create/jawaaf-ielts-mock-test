import type { StudyPlan } from './studyPlanEngine';

async function logoData(): Promise<string> {
  const response = await fetch('/images/home/jawaaf-logo-pdf.png');
  if (!response.ok) throw new Error('Logo could not be loaded.');
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Logo could not be read.'));
    reader.readAsDataURL(blob);
  });
}

export async function downloadStudyPlan(plan: StudyPlan) {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), logoData()]);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 18, width = 174, bottom = 274;
  let y = 20;
  const pageHeader = () => {
    pdf.addImage(logo, 'PNG', margin, 12, 50, 16);
    pdf.setDrawColor(218, 227, 239);
    pdf.line(margin, 32, 192, 32);
    y = 40;
  };
  const ensure = (height: number) => {
    if (y + height > bottom) { pdf.addPage(); pageHeader(); }
  };
  const text = (value: string, size = 10, bold = false, color: [number, number, number] = [36, 57, 82]) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
    const lines: string[] = pdf.splitTextToSize(value, width);
    const lineHeight = size * 0.45;
    for (const line of lines) { ensure(lineHeight); pdf.text(line, margin, y); y += lineHeight; }
    y += 2;
  };
  pageHeader();
  text('IELTS Study Plan', 21, true, [11, 35, 72]);
  const { current, target, weeks, priority } = plan.answers;
  text(`Current band: ${current === null ? 'Not sure' : current.toFixed(1)}   |   Target band: ${target.toFixed(1)}`);
  text(`Preparation: ${weeks} weeks   |   Priority: ${priority}`);
  text(plan.frequency, 11, true);
  text(plan.expectation);
  for (const week of plan.weeks) {
    ensure(24);
    y += 3;
    text(`Week ${week.week} — ${week.title}`, 14, true, [11, 35, 72]);
    text(week.objective);
    for (const activity of week.activities) text('• ' + activity);
  }
  ensure(30);
  y += 3;
  text('Jawaaf Consulting Academy Pvt. Ltd.', 11, true);
  text('New Plaza, Putalisadak, Kathmandu, Nepal | 01-4547115');
  text('jawaafielts.com | myjawaafofficial@gmail.com');
  text('This plan is a study guide. It does not guarantee an IELTS score.');
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    pdf.setFontSize(9);
    pdf.setTextColor(85, 105, 128);
    pdf.text(`Jawaaf IELTS Lab  |  ${page} / ${pages}`, margin, 287);
  }
  pdf.save('Jawaaf-IELTS-Study-Plan.pdf');
}
