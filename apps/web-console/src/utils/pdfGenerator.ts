import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const generateAssessmentReport = (data: any) => {
    const doc = new jsPDF();
    const {
        assessment,
        analytics,
        responses,
        missedQuestions
    } = data;

    // Title
    doc.setFontSize(18);
    doc.text(`Assessment Report: ${assessment.topic_name || 'N/A'}`, 14, 22);

    // Meta Details
    doc.setFontSize(11);
    const metaInfo = [
        ['Institution:', assessment.institutions?.name || 'N/A'],
        ['Department:', assessment.subjects?.departments?.name || 'N/A'],
        ['Class/Year/Sec:', `${assessment.subjects?.class_name || 'N/A'} / ${assessment.subjects?.year || 'N/A'} / ${assessment.section || 'N/A'}`],
        ['Subject Name:', assessment.subjects?.name || 'N/A'],
        ['Handling Staff:', assessment.teacher?.full_name || 'N/A'],
        ['Total Students:', (responses?.length || 0).toString()]
    ];

    autoTable(doc, {
        startY: 30,
        body: metaInfo,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 1 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
    });

    // Analytics Summary
    const summaryData = [
        ['Total Questions', analytics?.totalQuestions?.toString() || '0'],
        ['Total Marks', analytics?.totalMarks?.toString() || '0'],
        ['Average Score', `${analytics?.averageScore || 0}%`],
        ['Passed Students', analytics?.passedStudents?.toString() || '0']
    ];

    autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 10,
        head: [['Metric', 'Value']],
        body: summaryData,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185] }
    });

    // Submissions List
    if (responses && responses.length > 0) {
        const tableBody = responses.map((r: any) => [
            r.student_name || 'Unknown',
            r.prn || 'N/A',
            `${r.score}/${analytics?.totalMarks || 0}`,
            new Date(r.completed_at).toLocaleString()
        ]);

        autoTable(doc, {
            startY: (doc as any).lastAutoTable.finalY + 15,
            head: [['Student Name', 'PRN', 'Score', 'Completed At']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] }
        });
    }

    doc.save(`${assessment.topic_name || 'Assessment'}_Report.pdf`);
};

export const generateAssignmentReport = (assignment: any, submissions: any[]) => {
    const doc = new jsPDF();

    // Title
    doc.setFontSize(18);
    doc.text(`Assignment Report: ${assignment.title || 'N/A'}`, 14, 22);

    // Meta Details
    doc.setFontSize(11);
    const metaInfo = [
        ['Institution:', assignment.institutions?.name || 'N/A'],
        ['Department:', assignment.subjects?.departments?.name || 'N/A'],
        ['Class/Year/Sec:', `${assignment.subjects?.class_name || 'N/A'} / ${assignment.subjects?.year || 'N/A'} / ${assignment.section || 'N/A'}`],
        ['Subject Name:', assignment.subjects?.name || 'N/A'],
        ['Handling Staff:', assignment.teacher?.full_name || 'N/A'],
        ['Total Students:', submissions?.length.toString() || '0']
    ];

    autoTable(doc, {
        startY: 30,
        body: metaInfo,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 1 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
    });

    // Summary
    const submittedCount = submissions.filter((s: any) => s.status !== 'unsubmitted').length;
    const notSubmittedCount = submissions.filter((s: any) => s.status === 'unsubmitted').length;

    const summaryData = [
        ['Total Marks', assignment.total_marks?.toString() || '0'],
        ['Submitted', submittedCount.toString()],
        ['Not Submitted', notSubmittedCount.toString()],
        ['Due Date', assignment.due_date ? new Date(assignment.due_date).toLocaleDateString() : 'N/A']
    ];

    autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 10,
        head: [['Metric', 'Value']],
        body: summaryData,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185] }
    });

    // Submissions List
    if (submissions && submissions.length > 0) {
        const tableBody = submissions.map((s: any) => [
            s.student?.full_name || 'Unknown',
            s.student?.prn || 'N/A',
            s.status,
            s.status === 'graded' ? `${s.score}/${assignment.total_marks}` : '-'
        ]);

        autoTable(doc, {
            startY: (doc as any).lastAutoTable.finalY + 15,
            head: [['Student Name', 'PRN', 'Status', 'Score']],
            body: tableBody,
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] }
        });
    }

    doc.save(`${assignment.title || 'Assignment'}_Report.pdf`);
};

export const generateOverviewReport = async (data: any, title: string) => {
    const doc = new jsPDF();

    // Main Title
    doc.setFontSize(22);
    const mainTitle = data.institutionName || 'Institution';
    doc.text(mainTitle, 14, 22);
    
    // Sub Title
    doc.setFontSize(16);
    doc.text(`${title} Report`, 14, 32);

    // Meta Details
    doc.setFontSize(11);
    const metaInfo = [];
    
    if (data.name) {
        metaInfo.push(['Name:', data.name]);
    }
    if (data.departmentName) {
        metaInfo.push(['Department:', data.departmentName]);
    }
    if (data.className) {
        metaInfo.push(['Class/Section:', data.className]);
    }
    if (data.staffName) {
        metaInfo.push(['Staff Name:', data.staffName]);
    }

    autoTable(doc, {
        startY: 40,
        body: metaInfo,
        theme: 'plain',
        styles: { fontSize: 10, cellPadding: 1 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } }
    });

    // Analytics Summary
    const summaryData = [
        ['Total Staff', data.totalStaff?.toString() || '0'],
        ['Total Students', data.totalStudents?.toString() || '0'],
        ['Total Subjects', data.totalSubjects?.toString() || '0'],
        ['Total Assignments', data.totalAssignments?.toString() || '0']
    ];

    autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 10,
        head: [['Metric', 'Count']],
        body: summaryData,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185] }
    });

    // Charts
    if (data.chartData) {
        try {
            const chartY = (doc as any).lastAutoTable.finalY + 15;
            doc.setFontSize(14);
            doc.setTextColor(30, 30, 30);
            doc.text('Performance Analytics', 14, chartY);

            const cd = data.chartData;
            const submitted = cd.assignments?.submitted || 0;
            const unsubmitted = cd.assignments?.unsubmitted || 0;
            const attended = cd.assessments?.attended || 0;
            const unattended = cd.assessments?.unattended || 0;
            const pass = cd.assessments?.pass || 0;
            const fail = cd.assessments?.fail || 0;
            const freq = cd.assessments?.markFrequencies || [0, 0, 0, 0, 0];

            const makeUrl = (cfg: object) =>
                `https://quickchart.io/chart?c=${encodeURIComponent(JSON.stringify(cfg))}&w=280&h=250&backgroundColor=white`;

            const blobToBase64 = (blob: Blob) => new Promise<string>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.readAsDataURL(blob);
            });

            const noData = (label: string) => ({
                type: 'pie',
                data: { labels: ['No Data'], datasets: [{ data: [1], backgroundColor: ['#e0e0e0'] }] },
                options: { plugins: { title: { display: true, text: label }, legend: { display: false } } }
            });

            const chartConfigs = [
                (submitted === 0 && unsubmitted === 0) ? noData('Assignment Submissions') : {
                    type: 'pie',
                    data: { labels: ['Submitted', 'Not Submitted'], datasets: [{ data: [submitted, unsubmitted], backgroundColor: ['#26a69a', '#ef5350'] }] },
                    options: { plugins: { title: { display: true, text: 'Assignment Submissions' } } }
                },
                (attended === 0 && unattended === 0) ? noData('Assessment Attendance') : {
                    type: 'pie',
                    data: { labels: ['Attended', 'Absent'], datasets: [{ data: [attended, unattended], backgroundColor: ['#42a5f5', '#ffa726'] }] },
                    options: { plugins: { title: { display: true, text: 'Assessment Attendance' } } }
                },
                (pass === 0 && fail === 0) ? noData('Pass / Fail') : {
                    type: 'pie',
                    data: { labels: ['Pass', 'Fail'], datasets: [{ data: [pass, fail], backgroundColor: ['#66bb6a', '#ef5350'] }] },
                    options: { plugins: { title: { display: true, text: 'Pass / Fail' } } }
                },
                !freq.some((v: number) => v > 0) ? noData('Score Distribution') : {
                    type: 'bar',
                    data: {
                        labels: ['0-20%', '21-40%', '41-60%', '61-80%', '81-100%'],
                        datasets: [{ label: 'Students', data: freq, backgroundColor: ['#ef5350', '#ffa726', '#ffee58', '#42a5f5', '#66bb6a'] }]
                    },
                    options: {
                        plugins: { title: { display: true, text: 'Score Distribution' }, legend: { display: false } },
                        scales: { y: { beginAtZero: true } }
                    }
                }
            ];

            // Layout: 2×2 grid. Each cell 90×80mm, starting at chartY+10
            const positions = [
                { x: 14, y: chartY + 10 },
                { x: 110, y: chartY + 10 },
                { x: 14, y: chartY + 100 },
                { x: 110, y: chartY + 100 },
            ];

            for (let i = 0; i < chartConfigs.length; i++) {
                const url = makeUrl(chartConfigs[i]);
                const res = await fetch(url);
                const base64 = await blobToBase64(await res.blob());
                doc.addImage(base64, 'PNG', positions[i].x, positions[i].y, 85, 75);
            }

        } catch (e) {
            console.error('Failed to generate charts for PDF', e);
        }
    }

    doc.save(`${title.replace(/\s+/g, '_')}_Report.pdf`);
};
