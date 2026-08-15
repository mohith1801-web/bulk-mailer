const fileInput = document.getElementById("fileInput")

console.log(fileInput)
fileInput.addEventListener("change", function (event) {
    const file = event.target.files[0]
    console.log("File selected:", file)

    //reader
    const reader = new FileReader()

    reader.onload = function (event) {
        const data = (event.target.result)
        console.log("File data:", data)
        const workbook = XLSX.read(data, { type: "binary" })
        console.log("Workbook:", workbook)
        const sheetName = workbook.SheetNames[0]
        const sheet = workbook.Sheets[sheetName]
        const email = XLSX.utils.sheet_to_json(sheet,{header:'A'})
        console.log("Email data:", email)
    }

    reader.readAsBinaryString(file)
})